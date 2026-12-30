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

# Default robot component categories (created under the root part category)
ROBOT_CATEGORY_ROOT = '机器人部件'

ROBOT_CATEGORIES = {
    'body': '表皮 / 外观',
    'frame': '结构 / 骨架',
    'motion': '驱动 / 电机',
    'control': '控制 / 电子',
    'sensor': '传感器',
    'power': '电源 / 电池',
    'audio': '语音 / 音频',
    'thermal': '加热 / 温控',
    'light': '灯光',
    'packaging': '包装',
    'custom': '其他',
}

# Default robot component catalogue:
# (key, name, category, default_qty, default_ipn, description)
ROBOT_CATALOGUE = [
    ('silicone_skin', '硅胶仿生表皮', 'body', 1, 'RB-BODY-001', '亲肤硅胶仿生表皮'),
    ('waterproof_seal', '防水密封件', 'body', 1, 'RB-BODY-002', '防水密封件'),
    ('internal_frame', '内部金属骨架', 'frame', 1, 'RB-FRM-001', '内部金属支撑骨架'),
    ('outer_shell', '外壳结构件', 'frame', 1, 'RB-FRM-002', '外壳结构件'),
    ('fasteners', '紧固件 / 螺丝', 'frame', 20, 'RB-FRM-003', '紧固件 / 螺丝'),
    ('servo_motor', '关节伺服电机', 'motion', 12, 'RB-MOT-001', '关节驱动伺服电机'),
    ('gearbox', '减速箱 / 传动组件', 'motion', 4, 'RB-MOT-002', '减速箱 / 传动组件'),
    ('cooling_fan', '散热风扇', 'motion', 2, 'RB-MOT-003', '散热风扇'),
    ('ai_board', 'AI 主控板', 'control', 1, 'RB-CTL-001', 'AI 主控板'),
    ('harness', '线束', 'control', 1, 'RB-CTL-002', '线束'),
    ('wifi_bt', 'WiFi / 蓝牙模块', 'control', 1, 'RB-CTL-003', 'WiFi / 蓝牙模块'),
    ('display', '显示屏', 'control', 1, 'RB-CTL-004', '显示屏'),
    ('touch_sensor', '触摸 / 压力传感器', 'sensor', 4, 'RB-SEN-001', '触摸 / 压力传感器'),
    ('battery_pack', '锂电池组', 'power', 1, 'RB-PWR-001', '锂电池组'),
    ('charging_module', '充电管理模块', 'power', 1, 'RB-PWR-002', '充电管理模块'),
    ('mic_array', '麦克风阵列', 'audio', 1, 'RB-AUD-001', '麦克风阵列'),
    ('speaker', '扬声器', 'audio', 2, 'RB-AUD-002', '扬声器'),
    ('voice_module', '语音交互模块', 'audio', 1, 'RB-AUD-003', '语音交互模块'),
    ('heating_module', '加热模块', 'thermal', 2, 'RB-THM-001', '加热模块'),
    ('thermostat', '温控器', 'thermal', 1, 'RB-THM-002', '温控器'),
    ('led_light', 'LED 氛围灯', 'light', 4, 'RB-LGT-001', 'LED 氛围灯'),
    ('packaging', '包装箱 / 说明书', 'packaging', 1, 'RB-PKG-001', '包装箱 / 说明书'),
]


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

    result = dict(programme)
    result['milestones'] = milestones
    result['components'] = components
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


def _ensure_robot_categories() -> tuple:
    """Ensure the default robot part categories exist. Returns (root, mapping)."""
    from part.models import PartCategory

    root, _ = PartCategory.objects.get_or_create(name=ROBOT_CATEGORY_ROOT)

    categories = {}
    for key, name in ROBOT_CATEGORIES.items():
        category = PartCategory.objects.filter(name=name, parent=root).first()
        if not category:
            category = PartCategory.objects.create(name=name, parent=root)
        categories[key] = category

    return root, categories


def _seed_robot_parts() -> list:
    """Ensure the default robot parts exist (creating categories as needed).

    Returns a list of ``(key, name, category_key, default_qty, part)`` tuples.
    """
    from part.models import Part

    _, categories = _ensure_robot_categories()

    results = []
    for key, name, category_key, qty, ipn, description in ROBOT_CATALOGUE:
        part = Part.objects.filter(name__iexact=name).first()
        if not part:
            part = Part.objects.filter(IPN=ipn).first()
        if not part:
            part = Part.objects.create(
                name=name,
                description=description,
                category=categories.get(category_key) or categories['custom'],
                IPN=ipn,
                active=True,
                component=True,
                purchaseable=True,
                salable=False,
            )
        results.append((key, name, category_key, qty, part))

    return results


def _default_robot_components() -> list:
    """Build a default BOM component list linked to the default robot parts."""
    components = []
    for _key, name, category_key, qty, part in _seed_robot_parts():
        components.append(
            {
                'id': _new_id(),
                'name': name,
                'category': category_key,
                'qty': qty,
                'notes': '',
                'part_id': part.pk,
            }
        )
    return components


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
    """Require staff privileges for write operations."""

    @staticmethod
    def _staff_denied(request):
        if not request.user or not request.user.is_staff:
            return Response(
                {'detail': 'Staff privileges required'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return None


class ProgrammeList(_StaffWriteMixin, APIView):
    """List all programmes, or create a new programme."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        with _STORAGE_LOCK:
            data = _load_data()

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

        # Populate new programmes with the default robot BOM (can be disabled)
        if payload.get('default_components', True):
            try:
                programme['components'] = _default_robot_components()
            except Exception:  # pragma: no cover - never block programme creation
                programme['components'] = []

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

        root, _ = PartCategory.objects.get_or_create(name=ROBOT_CATEGORY_ROOT)
        child_name = ROBOT_CATEGORIES.get(category_key, ROBOT_CATEGORIES['custom'])
        category = PartCategory.objects.filter(name=child_name, parent=root).first()
        if not category:
            category = PartCategory.objects.create(name=child_name, parent=root)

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
    """Ensure the default robot part categories and parts exist."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        denied = self._staff_denied(request)
        if denied:
            return denied

        parts = _seed_robot_parts()

        return Response(
            {
                'root_category': ROBOT_CATEGORY_ROOT,
                'categories': len(ROBOT_CATEGORIES) + 1,
                'parts': len(parts),
            },
            status=status.HTTP_200_OK,
        )


class InvenTreeOverview(APIView):
    """Return summary counts from the main InvenTree tables for the dashboard."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from django.db.models import Sum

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
