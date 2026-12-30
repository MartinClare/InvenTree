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

    def get_ui_dashboard_items(self, request, context, **kwargs):
        """Add the 'Useful Tools' widget to the main Dashboard."""
        if not request.user.is_authenticated:
            return []

        return [
            {
                'key': 'useful-tools',
                'title': '常用工具 / Useful Tools',
                'description': (
                    'Quick access to 项目里程碑, parts, stock, production, '
                    'purchasing, sales and the user guide'
                ),
                'source': self.plugin_static_file(
                    'milestones.js:getDashboardTools'
                ),
                'options': {'width': 12, 'height': 4},
            }
        ]

    def get_ui_navigation_items(self, request, context, **kwargs):
        """Add a navigation tab linking to the milestone dashboard."""
        if not request.user.is_authenticated:
            return []

        return [
            {
                'key': 'milestone-dashboard',
                'title': '项目里程碑',
                'icon': 'ti:flag:outline',
                'options': {'url': 'plugin/milestones/programme'},
            },
            {
                'key': 'milestone-guide',
                'title': '使用指南',
                'icon': 'ti:book:outline',
                'options': {'url': 'plugin/milestones/guide'},
            },
        ]

    def get_ui_panels(self, request, context, **kwargs):
        """Add a component catalogue panel to Part and Part Category pages."""
        if not request.user.is_authenticated:
            return []

        context = context or {}

        if context.get('target_model') not in ('part', 'partcategory'):
            return []

        return [
            {
                'key': 'component-catalogue-panel',
                'title': '从部件库添加',
                'icon': 'ti:box:outline',
                'source': self.plugin_static_file(
                    'parts_catalogue.js:getPartsCataloguePanel'
                ),
            }
        ]

    def get_ui_routes(self, request, context, **kwargs):
        """Register the milestone dashboard route."""
        if not request.user.is_authenticated:
            return []

        return [
            {
                'key': 'milestone-programme',
                'title': '项目里程碑',
                'source': self.plugin_static_file(
                    'milestones.js:getMilestoneDashboard'
                ),
                'options': {'path': 'programme'},
            },
            {
                'key': 'milestone-guide',
                'title': '使用指南',
                'source': self.plugin_static_file(
                    'milestones.js:getGuidePage'
                ),
                'options': {'path': 'guide'},
            },
        ]
