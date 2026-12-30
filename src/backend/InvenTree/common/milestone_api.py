"""Lightweight programme / milestone dashboard API.

Provides a simple, self-contained milestone tracker which does not require any
database migrations: programme and milestone records are persisted in a JSON
file inside the InvenTree data directory.

API endpoints (mounted at ``/api/milestones/``):

- ``GET/POST  programmes/``                          : list / create programmes
- ``GET/PUT/PATCH/DELETE programmes/<pid>/``         : retrieve / update / delete a programme
- ``POST      programmes/<pid>/milestones/``         : create a milestone
- ``GET/PUT/PATCH/DELETE milestones/<mid>/``         : retrieve / update / delete a milestone
- ``POST      programmes/<pid>/components/``         : add a component to a programme
- ``GET/PUT/PATCH/DELETE components/<cid>/``         : retrieve / update / delete a component
- ``GET       overview/``                            : summary counts from the main InvenTree tables
- ``POST      parts/from-catalogue/``                : create a Part record from a preset catalogue item
"""

import json
import os
import tempfile
import threading
import uuid
from datetime import date, datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.urls import path
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

# Serialize read-modify-write access to the JSON data file
_STORAGE_LOCK = threading.RLock()

# Number of days before a target date at which a milestone is "due soon"
DUE_SOON_DAYS = 7

DATE_FORMAT = '%Y-%m-%d'

# Default OEM part categories (created as top-level Part Categories)
ROBOT_CATEGORIES = {
    'head': '头雕',
    'wig': '假发',
    'body': '身体',
    'clothing': '服装',
    'accessories': '手脚配件',
    'packaging': '包装盒',
    'custom': '其他',
}


def _storage_file() -> Path:
    """Return the path to the JSON data file (stored in the data directory)."""
    data_dir = Path(settings.MEDIA_ROOT).resolve().parent
    return data_dir / 'milestone_dashboard.json'


def _load_data() -> dict:
    """Load the programme data from disk."""
    path = _storage_file()

    if not path.exists():
        return {'programmes': []}

    try:
        with open(path, encoding='utf-8') as f:
            data = json.load(f)
    except (OSError, ValueError):
        return {'programmes': []}

    if not isinstance(data, dict) or not isinstance(data.get('programmes'), list):
        return {'programmes': []}

    return data


def _save_data(data: dict) -> None:
    """Atomically write the programme data to disk."""
    path = _storage_file()
    path.parent.mkdir(parents=True, exist_ok=True)

    fd, tmp_name = tempfile.mkstemp(
        prefix='milestone_dashboard.', suffix='.tmp', dir=str(path.parent)
    )
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_name, path)
    finally:
        if os.path.exists(tmp_name):
            try:
                os.remove(tmp_name)
            except OSError:
                pass


def _new_id() -> str:
    """Return a new unique identifier."""
    return uuid.uuid4().hex[:12]


def _parse_date(value, field: str, errors: list) -> str | None:
    """Validate an optional ``YYYY-MM-DD`` date value."""
    if value is None or value == '':
        return None

    if not isinstance(value, str):
        errors.append(f'{field}: expected a date string (YYYY-MM-DD)')
        return None

    value = value.strip()
    if not value:
        return None

    try:
        datetime.strptime(value, DATE_FORMAT)
    except ValueError:
        errors.append(f'{field}: invalid date "{value}" (expected YYYY-MM-DD)')
        return None

    return value


def _to_date(value: str | None) -> date | None:
    """Convert a stored date string into a ``date`` object."""
    if not value:
        return None
    try:
        return datetime.strptime(value, DATE_FORMAT).date()
    except (ValueError, TypeError):
        return None


def _clean_text(value, max_length: int = 200) -> str:
    """Normalize a text value."""
    if value is None:
        return ''
    return str(value).strip()[:max_length]


def _clamp_progress(value) -> int:
    """Clamp a progress value to the range 0..100."""
    try:
        number = int(round(float(value)))
    except (TypeError, ValueError):
        number = 0
    return max(0, min(100, number))


def _clamp_weight(value) -> float:
    """Clamp a milestone weight to a non-negative value."""
    try:
        number = float(value)
    except (TypeError, ValueError):
        number = 1.0
    if number < 0:
        number = 0.0
    return round(number, 3)


def _validate_milestone(payload: dict, existing: dict | None = None) -> tuple[dict, list]:
    """Validate and merge milestone payload data."""
    errors: list = []
    base = existing or {}

    name = _clean_text(
        payload.get('name', base.get('name', '')), max_length=200
    )
    if not name:
        errors.append('name: this field is required')

    target_date = _parse_date(
        payload.get('target_date', base.get('target_date')), 'target_date', errors
    )
    actual_date = _parse_date(
        payload.get('actual_date', base.get('actual_date')), 'actual_date', errors
    )

    if actual_date:
        progress = 100
    else:
        progress = _clamp_progress(payload.get('progress', base.get('progress', 0)))

    weight = _clamp_weight(payload.get('weight', base.get('weight', 1)))
    notes = _clean_text(payload.get('notes', base.get('notes', '')), max_length=2000)

    milestone = {
        **base,
        'id': base.get('id') or _new_id(),
        'name': name,
        'target_date': target_date,
        'actual_date': actual_date,
        'progress': progress,
        'weight': weight,
        'notes': notes,
    }

    return milestone, errors


def _validate_component(payload: dict, existing: dict | None = None) -> tuple[dict, list]:
    """Validate and merge component payload data."""
    errors: list = []
    base = existing or {}

    name = _clean_text(payload.get('name', base.get('name', '')), max_length=200)
    if not name:
        errors.append('name: this field is required')

    category = _clean_text(
        payload.get('category', base.get('category', 'custom')), max_length=50
    ).lower() or 'custom'

    try:
        qty = int(payload.get('qty', base.get('qty', 1)))
    except (TypeError, ValueError):
        qty = 1
    qty = max(1, min(9999, qty))

    notes = _clean_text(payload.get('notes', base.get('notes', '')), max_length=1000)

    # Optional link to a real InvenTree Part record
    part_id = payload.get('part_id', base.get('part_id'))
    if part_id in (None, '', 0):
        part_id = None
    else:
        try:
            part_id = int(part_id)
        except (TypeError, ValueError):
            errors.append('part_id: invalid part id')
            part_id = None
        else:
            from part.models import Part

            if not Part.objects.filter(pk=part_id).exists():
                errors.append('part_id: part not found')
                part_id = None

    component = {
        **base,
        'id': base.get('id') or _new_id(),
        'name': name,
        'category': category,
        'qty': qty,
        'notes': notes,
        'part_id': part_id,
    }

    return component, errors


def _validate_programme(payload: dict, existing: dict | None = None) -> tuple[dict, list]:
    """Validate and merge programme payload data."""
    errors: list = []
    base = existing or {}

    name = _clean_text(payload.get('name', base.get('name', '')), max_length=200)
    if not name:
        errors.append('name: this field is required')

    description = _clean_text(
        payload.get('description', base.get('description', '')), max_length=2000
    )
    start_date = _parse_date(
        payload.get('start_date', base.get('start_date')), 'start_date', errors
    )
    target_date = _parse_date(
        payload.get('target_date', base.get('target_date')), 'target_date', errors
    )

    if start_date and target_date:
        start = _to_date(start_date)
        target = _to_date(target_date)
        if start and target and target < start:
            errors.append('target_date: must not be before start_date')

    programme = {
        **base,
        'id': base.get('id') or _new_id(),
        'name': name,
        'description': description,
        'start_date': start_date,
        'target_date': target_date,
        'milestones': base.get('milestones', []),
        'components': base.get('components', []),
        'created_at': base.get('created_at') or timezone.now().isoformat(),
    }

    return programme, errors


def _enrich_milestone(milestone: dict, today: date) -> dict:
    """Return a copy of the milestone with derived progress / status fields."""
    item = dict(milestone)

    target = _to_date(item.get('target_date'))
    actual = _to_date(item.get('actual_date'))

    if actual:
        progress = 100
    else:
        progress = _clamp_progress(item.get('progress', 0))

    if actual:
        status_value = 'completed'
    elif not target:
        status_value = 'no_target'
    elif target < today:
        status_value = 'overdue'
    elif (target - today).days <= DUE_SOON_DAYS:
        status_value = 'due_soon'
    else:
        status_value = 'on_track'

    variance_days = None
    if actual and target:
        variance_days = (actual - target).days

    item['progress'] = progress
    item['status'] = status_value
    item['variance_days'] = variance_days
    item['days_to_target'] = (target - today).days if target else None

    return item


def _estimate_eta(
    programme: dict, milestones: list[dict], progress: float, actual_end: date | None, today: date
) -> dict:
    """Calculate a simple, linear ETA for a programme."""
    target = _to_date(programme.get('target_date'))

    if milestones and progress >= 100:
        eta_date = actual_end or today
        vs_target = (eta_date - target).days if target else None
        return {
            'date': eta_date.isoformat(),
            'basis': 'completed',
            'days_remaining': 0,
            'vs_target_days': vs_target,
            'status': 'completed',
        }

    start = _to_date(programme.get('start_date'))

    if progress > 0 and start and today > start:
        elapsed = max((today - start).days, 1)

        # Linear extrapolation: assume progress accrues at a constant rate
        total_days = elapsed * 100.0 / progress
        eta_date = start + timedelta(days=round(total_days))

        if eta_date < today:
            eta_date = today

        days_remaining = (eta_date - today).days
        vs_target = (eta_date - target).days if target else None

        if vs_target is None:
            eta_status = 'unknown'
        elif vs_target < 0:
            eta_status = 'ahead'
        elif vs_target == 0:
            eta_status = 'on_time'
        else:
            eta_status = 'behind'

        return {
            'date': eta_date.isoformat(),
            'basis': 'progress_rate',
            'days_remaining': days_remaining,
            'vs_target_days': vs_target,
            'status': eta_status,
        }

    return {
        'date': None,
        'basis': 'insufficient_data',
        'days_remaining': None,
        'vs_target_days': None,
        'status': 'unknown',
    }


def _enrich_programme(programme: dict, today: date | None = None) -> dict:
    """Return a copy of the programme with derived summary metrics."""
    today = today or timezone.localdate()

    raw_milestones = programme.get('milestones') or []
    milestones = [_enrich_milestone(m, today) for m in raw_milestones]

    # Sort milestones by target date (undated items last), then by name
    milestones.sort(
        key=lambda m: (m.get('target_date') is None, m.get('target_date') or '', m.get('name') or '')
    )

    total_weight = sum(_clamp_weight(m.get('weight', 1)) for m in milestones)

    if milestones and total_weight > 0:
        weighted = sum(
            m['progress'] * _clamp_weight(m.get('weight', 1)) for m in milestones
        )
        progress = round(weighted / total_weight, 1)
    elif milestones:
        progress = round(sum(m['progress'] for m in milestones) / len(milestones), 1)
    else:
        progress = 0.0

    completed = [m for m in milestones if m['status'] == 'completed']
    completed_count = len(completed)

    actual_dates = [_to_date(m.get('actual_date')) for m in completed]
    actual_dates = [d for d in actual_dates if d]
    actual_end = max(actual_dates) if actual_dates else None

    target = _to_date(programme.get('target_date'))

    if milestones and progress >= 100:
        status_value = 'completed'
    elif target and target < today and progress < 100:
        status_value = 'overdue'
    elif milestones:
        status_value = 'in_progress'
    else:
        status_value = 'empty'

    variance_days = None
    if status_value == 'completed' and actual_end and target:
        variance_days = (actual_end - target).days

    components = [dict(c) for c in (programme.get('components') or [])]
    component_qty = sum(int(c.get('qty') or 1) for c in components)

    # Enrich components which are linked to real InvenTree parts (with stock levels)
    part_ids = {c.get('part_id') for c in components if c.get('part_id')}

    if part_ids:
        from django.db.models import Sum

        from part.models import Part
        from stock.models import StockItem

        part_map = {p.pk: p for p in Part.objects.filter(pk__in=part_ids)}
        stock_map = {
            row['part_id']: row['total'] or 0
            for row in StockItem.objects.filter(part_id__in=part_ids)
            .values('part_id')
            .annotate(total=Sum('quantity'))
        }

        for component in components:
            part = part_map.get(component.get('part_id'))

            if part:
                component['part_detail'] = {
                    'pk': part.pk,
                    'name': part.name,
                    'full_name': getattr(part, 'full_name', None) or part.name,
                    'IPN': getattr(part, 'IPN', '') or '',
                    'in_stock': float(stock_map.get(part.pk, 0) or 0),
                    'units': getattr(part, 'units', '') or '',
                }
            else:
                component['part_detail'] = None
    else:
        for component in components:
            component['part_detail'] = None

    product_part = None
    product_part_id = programme.get('product_part_id')
    if product_part_id:
        from django.db.models import Sum

        from build.models import Build
        from part.models import BomItem, Part
        from stock.models import StockItem

        product = Part.objects.filter(pk=product_part_id).first()
        if product:
            in_stock = (
                StockItem.objects.filter(part=product).aggregate(total=Sum('quantity'))[
                    'total'
                ]
                or 0
            )
            product_part = {
                'pk': product.pk,
                'name': product.name,
                'full_name': getattr(product, 'full_name', None) or product.name,
                'IPN': getattr(product, 'IPN', '') or '',
                'in_stock': float(in_stock),
                'assembly': bool(getattr(product, 'assembly', False)),
                'salable': bool(getattr(product, 'salable', False)),
                'bom_item_count': BomItem.objects.filter(part=product).count(),
                'build_order_count': Build.objects.filter(part=product).count(),
            }

    result = dict(programme)
    result['milestones'] = milestones
    result['components'] = components
    result['product_part'] = product_part
    result['summary'] = {
        'milestone_count': len(milestones),
        'completed_count': completed_count,
        'component_count': len(components),
        'component_qty': component_qty,
        'progress': progress,
        'status': status_value,
        'start_date': programme.get('start_date'),
        'target_date': programme.get('target_date'),
        'actual_end_date': actual_end.isoformat() if actual_end else None,
        'variance_days': variance_days,
        'days_to_target': (target - today).days if target else None,
        'eta': _estimate_eta(programme, milestones, progress, actual_end, today),
    }

    return result


def _ensure_robot_categories() -> dict:
    """Ensure the default OEM part categories exist as top-level categories."""
    from part.models import PartCategory

    categories = {}
    for key, name in ROBOT_CATEGORIES.items():
        category = PartCategory.objects.filter(name=name, parent__isnull=True).first()
        if not category:
            category = PartCategory.objects.create(name=name, parent=None)
        categories[key] = category

    return categories


# Top-level category used for finished robot products (assembly parts)
PRODUCT_CATEGORY_NAME = '整机'


def _ensure_product_category():
    """Return the top-level part category used for finished robot products."""
    from part.models import PartCategory

    category = PartCategory.objects.filter(
        name=PRODUCT_CATEGORY_NAME, parent__isnull=True
    ).first()
    if not category:
        category = PartCategory.objects.create(name=PRODUCT_CATEGORY_NAME, parent=None)
    return category


def _create_product_part(programme: dict) -> int | None:
    """Create (or reuse) an assembly Part representing the finished robot product."""
    from part.models import Part

    name = (programme.get('name') or '机器人整机').strip()

    existing = Part.objects.filter(name__iexact=name, assembly=True).first()
    if existing:
        return existing.pk

    try:
        category = _ensure_product_category()
        part = Part.objects.create(
            name=name,
            description=programme.get('description') or f'整机产品：{name}',
            category=category,
            active=True,
            assembly=True,
            component=False,
            purchaseable=False,
            salable=True,
        )
        return part.pk
    except Exception:  # pragma: no cover - never block programme operations
        return None


def _sync_product_bom(programme: dict) -> None:
    """Sync programme components into the native InvenTree BOM of the product part.

    Only components linked to a real InvenTree Part (``part_id``) can be written
    into the native BOM. Quantities for duplicate parts are combined.
    """
    from decimal import Decimal

    product_id = programme.get('product_part_id')
    if not product_id:
        return

    from part.models import BomItem, Part

    product = Part.objects.filter(pk=product_id).first()
    if not product:
        return

    totals = {}
    for component in programme.get('components') or []:
        sub_id = component.get('part_id')
        if not sub_id:
            continue
        try:
            qty = int(component.get('qty') or 1)
        except (TypeError, ValueError):
            qty = 1
        if qty > 0:
            totals[sub_id] = totals.get(sub_id, 0) + qty

    # Rebuild the native BOM for this product so it always mirrors the programme BOM
    BomItem.objects.filter(part=product).delete()

    for sub_id, qty in totals.items():
        if sub_id == product.pk or qty <= 0:
            continue
        sub_part = Part.objects.filter(pk=sub_id).first()
        if not sub_part:
            continue
        try:
            item = BomItem(part=product, sub_part=sub_part, quantity=Decimal(qty))
            item.save()
        except Exception:  # pragma: no cover - skip invalid lines
            continue


def _ensure_product_part(programme: dict) -> int | None:
    """Ensure the programme has a linked product (assembly) part and synced BOM."""
    product_id = programme.get('product_part_id')

    if product_id:
        from part.models import Part

        if Part.objects.filter(pk=product_id).exists():
            return product_id

    product_id = _create_product_part(programme)
    if product_id:
        programme['product_part_id'] = product_id
        try:
            _sync_product_bom(programme)
        except Exception:  # pragma: no cover
            pass
    return product_id


def _find_programme(data: dict, programme_id: str) -> dict | None:
    for programme in data['programmes']:
        if programme.get('id') == programme_id:
            return programme
    return None


def _find_milestone(data: dict, milestone_id: str) -> tuple[dict | None, dict | None]:
    for programme in data['programmes']:
        for milestone in programme.get('milestones', []):
            if milestone.get('id') == milestone_id:
                return programme, milestone
    return None, None


def _find_component(data: dict, component_id: str) -> tuple[dict | None, dict | None]:
    for programme in data['programmes']:
        for component in programme.get('components', []):
            if component.get('id') == component_id:
                return programme, component
    return None, None


class _StaffWriteMixin:
    """Require edit privileges for write operations."""

    @staticmethod
    def _staff_denied(request):
        user = request.user

        if not user or not user.is_authenticated:
            return Response(
                {'detail': 'Authentication required'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if user.is_superuser or user.is_staff:
            return None

        # Non-admin users with add/change permissions on parts or BOM may also edit
        try:
            from users.permissions import check_user_role

            allowed = any(
                check_user_role(user, role, perm)
                for role in ('part', 'bom', 'part_category')
                for perm in ('add', 'change')
            )
        except Exception:  # pragma: no cover
            allowed = False

        if allowed:
            return None

        return Response(
            {'detail': 'Edit privileges required'},
            status=status.HTTP_403_FORBIDDEN,
        )


class ProgrammeList(_StaffWriteMixin, APIView):
    """List all programmes, or create a new programme."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        with _STORAGE_LOCK:
            data = _load_data()
            changed = False
            for programme in data['programmes']:
                if not programme.get('product_part_id'):
                    try:
                        if _ensure_product_part(programme):
                            changed = True
                    except Exception:  # pragma: no cover
                        pass
            if changed:
                _save_data(data)

        today = timezone.localdate()
        programmes = [_enrich_programme(p, today) for p in data['programmes']]
        programmes.sort(key=lambda p: (p.get('name') or '').lower())

        return Response({'programmes': programmes})

    def post(self, request):
        denied = self._staff_denied(request)
        if denied:
            return denied

        payload = request.data if isinstance(request.data, dict) else {}
        programme, errors = _validate_programme(payload)

        if errors:
            return Response({'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

        # Ensure the default OEM part categories exist (parts are added by users)
        try:
            _ensure_robot_categories()
        except Exception:  # pragma: no cover - never block programme creation
            pass

        # Create the finished-robot product Part (assembly) and sync its native BOM
        try:
            product_id = _create_product_part(programme)
            if product_id:
                programme['product_part_id'] = product_id
                _sync_product_bom(programme)
        except Exception:  # pragma: no cover
            pass

        with _STORAGE_LOCK:
            data = _load_data()
            data['programmes'].append(programme)
            _save_data(data)

        return Response(
            _enrich_programme(programme), status=status.HTTP_201_CREATED
        )


class ProgrammeDetail(_StaffWriteMixin, APIView):
    """Retrieve, update or delete a single programme."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, programme_id: str):
        with _STORAGE_LOCK:
            data = _load_data()
            programme = _find_programme(data, programme_id)

        if not programme:
            return Response(
                {'detail': 'Programme not found'}, status=status.HTTP_404_NOT_FOUND
            )

        return Response(_enrich_programme(programme))

    def put(self, request, programme_id: str):
        return self._update(request, programme_id)

    def patch(self, request, programme_id: str):
        return self._update(request, programme_id)

    def _update(self, request, programme_id: str):
        denied = self._staff_denied(request)
        if denied:
            return denied

        payload = request.data if isinstance(request.data, dict) else {}

        with _STORAGE_LOCK:
            data = _load_data()
            existing = _find_programme(data, programme_id)

            if not existing:
                return Response(
                    {'detail': 'Programme not found'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            programme, errors = _validate_programme(payload, existing)

            if errors:
                return Response(
                    {'errors': errors}, status=status.HTTP_400_BAD_REQUEST
                )

            # Allow linking an existing product Part, otherwise keep/ensure one
            if 'product_part_id' in payload:
                raw_part = payload.get('product_part_id')
                if raw_part in (None, '', 0):
                    programme['product_part_id'] = None
                else:
                    try:
                        from part.models import Part

                        candidate = int(raw_part)
                        if Part.objects.filter(pk=candidate).exists():
                            programme['product_part_id'] = candidate
                    except (TypeError, ValueError):
                        pass

            try:
                if not programme.get('product_part_id'):
                    _ensure_product_part(programme)
                else:
                    from part.models import Part

                    product = Part.objects.filter(
                        pk=programme['product_part_id']
                    ).first()
                    if product:
                        if product.name != programme['name']:
                            product.name = programme['name']
                        if programme.get('description'):
                            product.description = programme['description']
                        product.assembly = True
                        product.salable = True
                        product.save()
                _sync_product_bom(programme)
            except Exception:  # pragma: no cover
                pass

            index = data['programmes'].index(existing)
            data['programmes'][index] = programme
            _save_data(data)

        return Response(_enrich_programme(programme))

    def delete(self, request, programme_id: str):
        denied = self._staff_denied(request)
        if denied:
            return denied

        with _STORAGE_LOCK:
            data = _load_data()
            existing = _find_programme(data, programme_id)

            if not existing:
                return Response(
                    {'detail': 'Programme not found'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            data['programmes'].remove(existing)
            _save_data(data)

        return Response(status=status.HTTP_204_NO_CONTENT)


class MilestoneList(_StaffWriteMixin, APIView):
    """Create a new milestone within a programme."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, programme_id: str):
        denied = self._staff_denied(request)
        if denied:
            return denied

        payload = request.data if isinstance(request.data, dict) else {}

        with _STORAGE_LOCK:
            data = _load_data()
            programme = _find_programme(data, programme_id)

            if not programme:
                return Response(
                    {'detail': 'Programme not found'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            milestone, errors = _validate_milestone(payload)

            if errors:
                return Response(
                    {'errors': errors}, status=status.HTTP_400_BAD_REQUEST
                )

            programme.setdefault('milestones', []).append(milestone)
            _save_data(data)

            enriched = _enrich_programme(programme)

        created = next(
            (m for m in enriched['milestones'] if m.get('id') == milestone['id']),
            milestone,
        )

        return Response(created, status=status.HTTP_201_CREATED)


class MilestoneDetail(_StaffWriteMixin, APIView):
    """Retrieve, update or delete a single milestone."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, milestone_id: str):
        with _STORAGE_LOCK:
            data = _load_data()
            _, milestone = _find_milestone(data, milestone_id)

        if not milestone:
            return Response(
                {'detail': 'Milestone not found'}, status=status.HTTP_404_NOT_FOUND
            )

        return Response(_enrich_milestone(milestone, timezone.localdate()))

    def put(self, request, milestone_id: str):
        return self._update(request, milestone_id)

    def patch(self, request, milestone_id: str):
        return self._update(request, milestone_id)

    def _update(self, request, milestone_id: str):
        denied = self._staff_denied(request)
        if denied:
            return denied

        payload = request.data if isinstance(request.data, dict) else {}

        with _STORAGE_LOCK:
            data = _load_data()
            programme, existing = _find_milestone(data, milestone_id)

            if not programme or not existing:
                return Response(
                    {'detail': 'Milestone not found'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            milestone, errors = _validate_milestone(payload, existing)

            if errors:
                return Response(
                    {'errors': errors}, status=status.HTTP_400_BAD_REQUEST
                )

            milestones = programme['milestones']
            index = milestones.index(existing)
            milestones[index] = milestone
            _save_data(data)

            enriched = _enrich_programme(programme)

        updated = next(
            (m for m in enriched['milestones'] if m.get('id') == milestone['id']),
            milestone,
        )

        return Response(updated)

    def delete(self, request, milestone_id: str):
        denied = self._staff_denied(request)
        if denied:
            return denied

        with _STORAGE_LOCK:
            data = _load_data()
            programme, existing = _find_milestone(data, milestone_id)

            if not programme or not existing:
                return Response(
                    {'detail': 'Milestone not found'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            programme['milestones'].remove(existing)
            _save_data(data)

        return Response(status=status.HTTP_204_NO_CONTENT)


class ComponentList(_StaffWriteMixin, APIView):
    """Add a component to a programme."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, programme_id: str):
        denied = self._staff_denied(request)
        if denied:
            return denied

        payload = request.data if isinstance(request.data, dict) else {}

        with _STORAGE_LOCK:
            data = _load_data()
            programme = _find_programme(data, programme_id)

            if not programme:
                return Response(
                    {'detail': 'Programme not found'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            component, errors = _validate_component(payload)

            if errors:
                return Response(
                    {'errors': errors}, status=status.HTTP_400_BAD_REQUEST
                )

            programme.setdefault('components', []).append(component)
            try:
                if not programme.get('product_part_id'):
                    _ensure_product_part(programme)
                _sync_product_bom(programme)
            except Exception:  # pragma: no cover
                pass
            _save_data(data)

        return Response(component, status=status.HTTP_201_CREATED)


class ComponentDetail(_StaffWriteMixin, APIView):
    """Retrieve, update or delete a single component."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, component_id: str):
        with _STORAGE_LOCK:
            data = _load_data()
            _, component = _find_component(data, component_id)

        if not component:
            return Response(
                {'detail': 'Component not found'}, status=status.HTTP_404_NOT_FOUND
            )

        return Response(component)

    def put(self, request, component_id: str):
        return self._update(request, component_id)

    def patch(self, request, component_id: str):
        return self._update(request, component_id)

    def _update(self, request, component_id: str):
        denied = self._staff_denied(request)
        if denied:
            return denied

        payload = request.data if isinstance(request.data, dict) else {}

        with _STORAGE_LOCK:
            data = _load_data()
            programme, existing = _find_component(data, component_id)

            if not programme or not existing:
                return Response(
                    {'detail': 'Component not found'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            component, errors = _validate_component(payload, existing)

            if errors:
                return Response(
                    {'errors': errors}, status=status.HTTP_400_BAD_REQUEST
                )

            components = programme['components']
            index = components.index(existing)
            components[index] = component
            try:
                _sync_product_bom(programme)
            except Exception:  # pragma: no cover
                pass
            _save_data(data)

        return Response(component)

    def delete(self, request, component_id: str):
        denied = self._staff_denied(request)
        if denied:
            return denied

        with _STORAGE_LOCK:
            data = _load_data()
            programme, existing = _find_component(data, component_id)

            if not programme or not existing:
                return Response(
                    {'detail': 'Component not found'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            programme['components'].remove(existing)
            try:
                _sync_product_bom(programme)
            except Exception:  # pragma: no cover
                pass
            _save_data(data)

        return Response(status=status.HTTP_204_NO_CONTENT)


class PartFromCatalogue(_StaffWriteMixin, APIView):
    """Create a real InvenTree Part from a component catalogue preset."""

    permission_classes = [permissions.IsAuthenticated]

    @staticmethod
    def _serialize(part, created: bool) -> dict:
        return {
            'pk': part.pk,
            'name': part.name,
            'full_name': getattr(part, 'full_name', None) or part.name,
            'IPN': getattr(part, 'IPN', '') or '',
            'created': created,
            'category': part.category.name if part.category else '',
        }

    def post(self, request):
        denied = self._staff_denied(request)
        if denied:
            return denied

        payload = request.data if isinstance(request.data, dict) else {}

        name = _clean_text(payload.get('name'), max_length=200)

        if not name:
            return Response(
                {'errors': ['name: this field is required']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        category_key = (
            _clean_text(payload.get('category', 'custom'), max_length=50).lower()
            or 'custom'
        )
        description = _clean_text(payload.get('description', ''), max_length=500)
        ipn = _clean_text(payload.get('ipn', ''), max_length=100)

        from part.models import Part, PartCategory

        existing = Part.objects.filter(name__iexact=name).first()
        if existing:
            return Response(self._serialize(existing, created=False))

        categories = _ensure_robot_categories()
        category = categories.get(category_key) or categories['custom']

        part = Part.objects.create(
            name=name,
            description=description or name,
            category=category,
            IPN=ipn or None,
            active=True,
            component=True,
            purchaseable=True,
            salable=False,
        )

        return Response(self._serialize(part, created=True), status=status.HTTP_201_CREATED)


class RobotDefaults(_StaffWriteMixin, APIView):
    """Ensure the default OEM part categories exist (no parts are created)."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        denied = self._staff_denied(request)
        if denied:
            return denied

        _ensure_robot_categories()

        return Response(
            {'categories': len(ROBOT_CATEGORIES)},
            status=status.HTTP_200_OK,
        )


class InvenTreeOverview(APIView):
    """Return summary counts from the main InvenTree tables for the dashboard."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from django.db.models import Sum

        # Make sure the default robot part sub-categories are present
        try:
            _ensure_robot_categories()
        except Exception:  # pragma: no cover
            pass

        from build.models import Build
        from common.models import ProjectCode
        from company.models import Company
        from order.models import PurchaseOrder, SalesOrder
        from part.models import Part, PartCategory
        from stock.models import StockItem, StockLocation

        stock_total = StockItem.objects.aggregate(total=Sum('quantity'))['total']

        data = {
            'parts': {
                'total': Part.objects.count(),
                'active': Part.objects.filter(active=True).count(),
                'categories': PartCategory.objects.count(),
            },
            'stock': {
                'items': StockItem.objects.count(),
                'quantity': float(stock_total or 0),
                'locations': StockLocation.objects.count(),
            },
            'manufacturing': {
                'build_orders': Build.objects.count(),
            },
            'purchasing': {
                'purchase_orders': PurchaseOrder.objects.count(),
                'suppliers': Company.objects.filter(is_supplier=True).count(),
            },
            'sales': {
                'sales_orders': SalesOrder.objects.count(),
                'customers': Company.objects.filter(is_customer=True).count(),
            },
            'companies': {
                'total': Company.objects.count(),
                'manufacturers': Company.objects.filter(is_manufacturer=True).count(),
            },
            'project_codes': ProjectCode.objects.count(),
        }

        return Response(data)


milestone_api_urls = [
    path(
        'overview/',
        InvenTreeOverview.as_view(),
        name='api-milestone-overview',
    ),
    path(
        'parts/from-catalogue/',
        PartFromCatalogue.as_view(),
        name='api-milestone-part-from-catalogue',
    ),
    path(
        'robot-defaults/',
        RobotDefaults.as_view(),
        name='api-milestone-robot-defaults',
    ),
    path(
        'programmes/',
        ProgrammeList.as_view(),
        name='api-milestone-programme-list',
    ),
    path(
        'programmes/<str:programme_id>/',
        ProgrammeDetail.as_view(),
        name='api-milestone-programme-detail',
    ),
    path(
        'programmes/<str:programme_id>/milestones/',
        MilestoneList.as_view(),
        name='api-milestone-list',
    ),
    path(
        'milestones/<str:milestone_id>/',
        MilestoneDetail.as_view(),
        name='api-milestone-detail',
    ),
    path(
        'programmes/<str:programme_id>/components/',
        ComponentList.as_view(),
        name='api-component-list',
    ),
    path(
        'components/<str:component_id>/',
        ComponentDetail.as_view(),
        name='api-component-detail',
    ),
]
