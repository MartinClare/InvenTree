/**
 * Component catalogue panel for InvenTree Part / Part Category pages.
 *
 * Shows the same robot component presets as the 项目里程碑 dashboard.
 * Clicking a preset creates a real Part record (with a matching category)
 * ready to be linked to programme components.
 */

const React = window.React;
const M = window.MantineCore;
const h = React.createElement;
const { useState, useEffect, useMemo } = React;

const API_URL = '/api/milestones/parts/from-catalogue/';

const STRINGS = {
  en: {
    title: 'Add from Component Catalogue',
    subtitle:
      'Click a preset component to create a matching Part record in the corresponding OEM category.',
    customName: 'Custom part name',
    customPlaceholder: 'Enter a custom part name...',
    createCustom: 'Create Part',
    creating: 'Creating...',
    created: 'Part created',
    exists: 'Part already exists',
    openPart: 'Open Part',
    readonly: 'Staff privileges are required to create parts.',
    nameRequired: 'Please enter a part name.',
    error: 'Failed to create part',
    cat_head: 'Head Sculpt',
    cat_wig: 'Wig',
    cat_body: 'Body',
    cat_clothing: 'Clothing',
    cat_accessories: 'Hands / Feet & Accessories',
    cat_packaging: 'Packaging',
    cat_custom: 'Other',
    p_head_3d_model: 'Head sculpt — 3D modelling',
    p_head_white_model: 'Head sculpt — white prototype',
    p_head_production: 'Head sculpt — production',
    p_head_motor_installed: 'Head sculpt — motor installed',
    p_wig: 'Wig',
    p_body: 'Body (base figure)',
    p_body_skin: 'Body skin / exterior',
    p_clothing_set: 'Clothing set',
    p_clothing_accessories: 'Clothing accessories',
    p_hands_feet: 'Hands / feet parts',
    p_eyes: 'Eyes',
    p_base_stand: 'Base / stand',
    p_power_adapter: 'Power adapter / cable',
    p_care_kit: 'Care / cleaning kit',
    p_packaging_box: 'Packaging box',
    p_manual: 'Manual / warranty card',
    p_foam_insert: 'Foam insert',
    p_outer_carton: 'Outer carton'
  },
  zh: {
    title: '从部件库添加零件',
    subtitle:
      '点击下方预设部件，即可在对应 OEM 类别下创建真实零件记录，并可直接在 项目里程碑 中关联使用。',
    customName: '自定义零件名称',
    customPlaceholder: '输入自定义零件名称...',
    createCustom: '创建零件',
    creating: '创建中...',
    created: '已创建零件',
    exists: '零件已存在',
    openPart: '查看零件',
    readonly: '需要管理员/职员权限才能创建零件。',
    nameRequired: '请输入零件名称。',
    error: '创建零件失败',
    cat_head: '头雕',
    cat_wig: '假发',
    cat_body: '身体',
    cat_clothing: '服装',
    cat_accessories: '手脚配件',
    cat_packaging: '包装盒',
    cat_custom: '其他',
    p_head_3d_model: '头雕 — 3D 建模',
    p_head_white_model: '头雕 — 白模',
    p_head_production: '头雕 — 成品（生产）',
    p_head_motor_installed: '头雕 — 已安装电机',
    p_wig: '假发',
    p_body: '身体（素体）',
    p_body_skin: '身体外皮 / 硅胶表皮',
    p_clothing_set: '服装（套装）',
    p_clothing_accessories: '服饰配件',
    p_hands_feet: '手部 / 脚部',
    p_eyes: '眼球 / 眼珠',
    p_base_stand: '底座 / 支架',
    p_power_adapter: '充电器 / 电源线',
    p_care_kit: '保养 / 清洁配件',
    p_packaging_box: '包装盒',
    p_manual: '说明书 / 保修卡',
    p_foam_insert: '内衬 / 保丽龙',
    p_outer_carton: '外箱'
  }
};

const CATEGORY_COLORS = {
  head: 'orange',
  wig: 'pink',
  body: 'teal',
  clothing: 'violet',
  accessories: 'cyan',
  packaging: 'grape',
  custom: 'gray'
};

const CATALOGUE = [
  { key: 'p_head_3d_model', category: 'head', icon: '🖥️' },
  { key: 'p_head_white_model', category: 'head', icon: '🗿' },
  { key: 'p_head_production', category: 'head', icon: '🏭' },
  { key: 'p_head_motor_installed', category: 'head', icon: '⚙️' },
  { key: 'p_wig', category: 'wig', icon: '💇' },
  { key: 'p_body', category: 'body', icon: '🧍' },
  { key: 'p_body_skin', category: 'body', icon: '🧴' },
  { key: 'p_clothing_set', category: 'clothing', icon: '👗' },
  { key: 'p_clothing_accessories', category: 'clothing', icon: '🎀' },
  { key: 'p_hands_feet', category: 'accessories', icon: '✋' },
  { key: 'p_eyes', category: 'accessories', icon: '👁️' },
  { key: 'p_base_stand', category: 'accessories', icon: '🧱' },
  { key: 'p_power_adapter', category: 'accessories', icon: '🔌' },
  { key: 'p_care_kit', category: 'accessories', icon: '🧼' },
  { key: 'p_packaging_box', category: 'packaging', icon: '📦' },
  { key: 'p_manual', category: 'packaging', icon: '📄' },
  { key: 'p_foam_insert', category: 'packaging', icon: '🧊' },
  { key: 'p_outer_carton', category: 'packaging', icon: '📦' }
];

function getTranslator(context) {
  const locale = String(context?.locale || '').toLowerCase();
  const lang = locale.startsWith('zh') ? 'zh' : 'en';
  return (key) => STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
}

function isStaffUser(context) {
  const user = context?.user;
  if (!user) return false;
  try {
    if (typeof user.isStaff === 'function' && user.isStaff()) return true;
    if (typeof user.isSuperuser === 'function' && user.isSuperuser()) return true;
    if (typeof user.hasChangeRole === 'function') {
      return !!(
        user.hasChangeRole('part') ||
        user.hasChangeRole('bom') ||
        user.hasChangeRole('part_category')
      );
    }
    const roles = user.roles || {};
    return ['part', 'bom', 'part_category'].some(
      (role) => Array.isArray(roles[role]) && roles[role].includes('change')
    );
  } catch {
    // ignore
  }
  return !!(user.is_staff || user.is_superuser);
}

function extractError(error, fallback) {
  const data = error?.response?.data;
  if (data?.errors && Array.isArray(data.errors)) return data.errors.join('; ');
  if (typeof data?.detail === 'string') return data.detail;
  return fallback;
}

function PartsCataloguePanel({ context }) {
  const t = useMemo(() => getTranslator(context), [context?.locale]);
  const api = context.api;
  const staff = isStaffUser(context);

  const [busyKey, setBusyKey] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [customName, setCustomName] = useState('');

  useEffect(() => {
    // Panel context changes when navigating between parts; reset transient state
    setResult(null);
    setError(null);
    setBusyKey(null);
  }, [context?.id]);

  const createPart = async (name, category, busyId) => {
    if (!name || !name.trim()) {
      setError(t('nameRequired'));
      return;
    }
    setBusyKey(busyId);
    setError(null);
    setResult(null);
    try {
      const response = await api.post(API_URL, {
        name: name.trim(),
        category,
        description: name.trim()
      });
      setResult(response.data);
    } catch (err) {
      setError(extractError(err, t('error')));
    } finally {
      setBusyKey(null);
    }
  };

  const openPart = (pk) => {
    try {
      if (typeof context.navigate === 'function') {
        context.navigate(`/part/${pk}/`);
        return;
      }
    } catch {
      // ignore
    }
    window.location.href = `${context.host || ''}/web/part/${pk}/`;
  };

  return h(
    M.Stack,
    { gap: 'md', p: 'xs' },
    h(
      M.Box,
      null,
      h(M.Text, { size: 'md', fw: 700 }, `🤖 ${t('title')}`),
      h(M.Text, { size: 'xs', c: 'dimmed', mt: 4, maw: 760 }, t('subtitle'))
    ),

    !staff
      ? h(M.Alert, { color: 'yellow', variant: 'light' }, t('readonly'))
      : null,

    error
      ? h(
          M.Alert,
          { color: 'red', variant: 'light', withCloseButton: true, onClose: () => setError(null) },
          String(error)
        )
      : null,

    result
      ? h(
          M.Alert,
          {
            color: result.created ? 'green' : 'blue',
            variant: 'light',
            title: `${result.created ? '✅ ' + t('created') : 'ℹ️ ' + t('exists')}: ${result.full_name}${result.IPN ? ` [${result.IPN}]` : ''}`,
            withCloseButton: true,
            onClose: () => setResult(null)
          },
          h(
            M.Group,
            { gap: 'sm', mt: 4 },
            h(M.Badge, { variant: 'light' }, result.category || '—'),
            h(
              M.Button,
              { size: 'xs', variant: 'light', onClick: () => openPart(result.pk) },
              `🔗 ${t('openPart')}`
            )
          )
        )
      : null,

    // Preset catalogue grid
    h(
      'div',
      {
        style: {
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
          gap: 8
        }
      },
      CATALOGUE.map((preset) =>
        h(
          M.Button,
          {
            key: preset.key,
            variant: 'light',
            color: CATEGORY_COLORS[preset.category] || 'gray',
            disabled: !staff || busyKey !== null,
            loading: busyKey === preset.key,
            onClick: () => createPart(t(preset.key), preset.category, preset.key),
            styles: {
              root: {
                height: 'auto',
                padding: '8px 10px',
                justifyContent: 'flex-start'
              },
              label: { whiteSpace: 'normal', textAlign: 'left' }
            }
          },
          h(
            'span',
            { style: { marginRight: 6, fontSize: 18 } },
            preset.icon
          ),
          h(
            'span',
            { style: { fontSize: 13 } },
            t(preset.key),
            h(
              'span',
              { style: { display: 'block', fontSize: 11, opacity: 0.7 } },
              t(`cat_${preset.category}`)
            )
          )
        )
      )
    ),

    h(M.Divider, { label: t('customName'), labelPosition: 'left' }),

    h(
      M.Group,
      { align: 'flex-end', wrap: 'wrap' },
      h(M.TextInput, {
        placeholder: t('customPlaceholder'),
        value: customName,
        disabled: !staff || busyKey !== null,
        onChange: (e) => setCustomName(e.currentTarget.value),
        style: { flex: '1 1 260px' }
      }),
      h(
        M.Button,
        {
          disabled: !staff || busyKey !== null,
          loading: busyKey === '__custom__',
          onClick: async () => {
            const name = customName.trim();
            await createPart(name, 'custom', '__custom__');
            if (name) setCustomName('');
          }
        },
        `+ ${t('createCustom')}`
      )
    )
  );
}

export function getPartsCataloguePanel(context) {
  return h(PartsCataloguePanel, { context });
}
