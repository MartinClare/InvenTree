"""Built-in plugin providing the programme / milestone dashboard UI."""

from django.utils.translation import gettext_lazy as _

from plugin import InvenTreePlugin
from plugin.mixins import UserInterfaceMixin


class MilestoneDashboardPlugin(UserInterfaceMixin, InvenTreePlugin):
    """Adds a lightweight programme / milestone dashboard to the user interface."""

    NAME = 'Milestone Dashboard'
    SLUG = 'milestones'
    TITLE = _('Programme Milestones')
    DESCRIPTION = _(
        'Lightweight project programme and milestone tracking dashboard'
    )
    VERSION = '1.0.0'

    def get_ui_navigation_items(self, request, context, **kwargs):
        """Add a navigation tab linking to the milestone dashboard."""
        if not request.user.is_authenticated:
            return []

        return [
            {
                'key': 'milestone-dashboard',
                'title': _('Milestones'),
                'icon': 'ti:flag:outline',
                'options': {'url': 'plugin/milestones/programme'},
            }
        ]

    def get_ui_routes(self, request, context, **kwargs):
        """Register the milestone dashboard route."""
        if not request.user.is_authenticated:
            return []

        return [
            {
                'key': 'milestone-programme',
                'title': _('Programme Milestones'),
                'source': self.plugin_static_file(
                    'milestones.js:getMilestoneDashboard'
                ),
                'options': {'path': 'programme'},
            }
        ]
