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
      'Click a preset component to create a matching Part record in the robot component category.',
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
    cat_body: 'Skin / Exterior',
    cat_frame: 'Structure / Frame',
    cat_motion: 'Motion / Actuators',
    cat_control: 'Control / Electronics',
    cat_sensor: 'Sensors',
    cat_power: 'Power / Battery',
    cat_audio: 'Voice / Audio',
    cat_thermal: 'Heating / Thermal',
    cat_light: 'Lighting',
    cat_packaging: 'Packaging',
    cat_custom: 'Other',
    p_silicone_skin: 'Silicone bionic skin',
    p_internal_frame: 'Internal metal skeleton',
    p_outer_shell: 'Outer shell structure',
    p_servo_motor: 'Joint servo motor',
    p_gearbox: 'Gearbox / transmission',
    p_ai_board: 'AI main control board',
    p_harness: 'Wiring harness',
    p_wifi_bt: 'WiFi / Bluetooth module',
    p_display: 'Display screen',
    p_touch_sensor: 'Touch / pressure sensor',
    p_mic_array: 'Microphone array',
    p_speaker: 'Speaker',
    p_voice_module: 'Voice interaction module',
    p_heating_module: 'Heating module',
    p_thermostat: 'Thermostat / temp. controller',
    p_battery_pack: 'Li-ion battery pack',
    p_charging_module: 'Charging management module',
    p_led_light: 'LED ambient light',
    p_fasteners: 'Fasteners / screws',
    p_waterproof_seal: 'Waterproof seals',
    p_cooling_fan: 'Cooling fan',
    p_packaging: 'Packaging box & manual'
  },
  zh: {
    title: '从部件库添加零件',
    subtitle:
      '点击下方预设部件，即可在「机器人部件」分类下创建对应的真实零件记录，并可直接在 项目里程碑 中关联使用。',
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
    cat_body: '表皮 / 外观',
    cat_frame: '结构 / 骨架',
    cat_motion: '驱动 / 电机',
    cat_control: '控制 / 电子',
    cat_sensor: '传感器',
    cat_power: '电源 / 电池',
    cat_audio: '语音 / 音频',
    cat_thermal: '加热 / 温控',
    cat_light: '灯光',
    cat_packaging: '包装',
    cat_custom: '其他',
    p_silicone_skin: '硅胶仿生表皮',
    p_internal_frame: '内部金属骨架',
    p_outer_shell: '外壳结构件',
    p_servo_motor: '关节伺服电机',
    p_gearbox: '减速箱 / 传动组件',
    p_ai_board: 'AI 主控板',
    p_harness: '线束',
    p_wifi_bt: 'WiFi / 蓝牙模块',
    p_display: '显示屏',
    p_touch_sensor: '触摸 / 压力传感器',
    p_mic_array: '麦克风阵列',
    p_speaker: '扬声器',
    p_voice_module: '语音交互模块',
    p_heating_module: '加热模块',
    p_thermostat: '温控器',
    p_battery_pack: '锂电池组',
    p_charging_module: '充电管理模块',
    p_led_light: 'LED 氛围灯',
    p_fasteners: '紧固件 / 螺丝',
    p_waterproof_seal: '防水密封件',
    p_cooling_fan: '散热风扇',
    p_packaging: '包装箱 / 说明书'
  }
};

const CATEGORY_COLORS = {
  body: 'pink',
  frame: 'gray',
  motion: 'blue',
  control: 'indigo',
  sensor: 'cyan',
  power: 'green',
  audio: 'violet',
  thermal: 'orange',
  light: 'yellow',
  packaging: 'grape',
  custom: 'gray'
};

const CATALOGUE = [
  { key: 'p_silicone_skin', category: 'body', icon: '🧴' },
  { key: 'p_internal_frame', category: 'frame', icon: '🦴' },
  { key: 'p_outer_shell', category: 'frame', icon: '🛡️' },
  { key: 'p_servo_motor', category: 'motion', icon: '🦾' },
  { key: 'p_gearbox', category: 'motion', icon: '⚙️' },
  { key: 'p_cooling_fan', category: 'motion', icon: '🌀' },
  { key: 'p_ai_board', category: 'control', icon: '🧠' },
  { key: 'p_harness', category: 'control', icon: '🧵' },
  { key: 'p_wifi_bt', category: 'control', icon: '📶' },
  { key: 'p_display', category: 'control', icon: '🖥️' },
  { key: 'p_touch_sensor', category: 'sensor', icon: '🧲' },
  { key: 'p_battery_pack', category: 'power', icon: '🔋' },
  { key: 'p_charging_module', category: 'power', icon: '🔌' },
  { key: 'p_mic_array', category: 'audio', icon: '🎙️' },
  { key: 'p_speaker', category: 'audio', icon: '🔊' },
  { key: 'p_voice_module', category: 'audio', icon: '🗣️' },
  { key: 'p_heating_module', category: 'thermal', icon: '🔥' },
  { key: 'p_thermostat', category: 'thermal', icon: '🌡️' },
  { key: 'p_led_light', category: 'light', icon: '💡' },
  { key: 'p_fasteners', category: 'frame', icon: '🔩' },
  { key: 'p_waterproof_seal', category: 'body', icon: '💧' },
  { key: 'p_packaging', category: 'packaging', icon: '📦' }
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
    if (typeof user.isStaff === 'function') return !!user.isStaff();
  } catch {
    // ignore
  }
  return !!(user.is_staff || user.isStaff);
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
