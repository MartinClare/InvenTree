/**
 * Programme / Milestone dashboard plugin for InvenTree.
 *
 * Rendered as a plugin route at /web/plugin/milestones/programme
 * Uses the shared React / Mantine globals provided by the InvenTree frontend.
 */

const React = window.React;
const M = window.MantineCore;
const h = React.createElement;
const { useState, useEffect, useCallback, useMemo } = React;

const API_BASE = '/api/milestones/';

// ---------------------------------------------------------------------------
// Translations (English / Simplified Chinese)
// ---------------------------------------------------------------------------

const STRINGS = {
  en: {
    title: 'Programme Milestones',
    subtitle:
      'Lightweight project programme tracking: milestones, target vs. actual dates and estimated completion time (ETA).',
    newProgramme: 'New Programme',
    editProgramme: 'Edit Programme',
    deleteProgramme: 'Delete Programme',
    addMilestone: 'Add Milestone',
    editMilestone: 'Edit Milestone',
    refresh: 'Refresh',
    loading: 'Loading...',
    loadError: 'Failed to load programme data',
    saveError: 'Failed to save changes',
    noProgrammes: 'No programmes yet',
    noProgrammesHint:
      'Create the first programme to start tracking milestones and progress.',
    noMilestones: 'No milestones have been defined for this programme.',
    name: 'Name',
    description: 'Description',
    startDate: 'Start Date',
    targetDate: 'Target Date',
    actualDate: 'Actual Date',
    notes: 'Notes',
    progress: 'Progress',
    weight: 'Weight',
    status: 'Status',
    milestone: 'Milestone',
    milestones: 'Milestones',
    variance: 'Variance',
    actions: 'Actions',
    edit: 'Edit',
    delete: 'Delete',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving...',
    confirmDelete: 'Confirm Delete',
    confirmDeleteProgramme:
      'Delete this programme and all of its milestones? This cannot be undone.',
    confirmDeleteMilestone:
      'Delete this milestone? This cannot be undone.',
    programmes: 'Programmes',
    overallProgress: 'Overall Progress',
    completed: 'Completed',
    overdue: 'Overdue',
    inProgress: 'In Progress',
    onTrack: 'On Track',
    dueSoon: 'Due Soon',
    noTarget: 'No Target Date',
    empty: 'Not Started',
    completedCount: 'completed',
    eta: 'Estimated Completion (ETA)',
    etaUnknown: 'Not enough data to estimate completion',
    actualCompletion: 'Completed On',
    daysRemaining: 'days remaining',
    aheadBy: 'ahead of target by',
    behindBy: 'behind target by',
    onTarget: 'on target',
    days: 'days',
    lateBy: 'late by',
    earlyBy: 'early by',
    onTime: 'on time',
    targetLabel: 'Target',
    startLabel: 'Start',
    etaLabel: 'ETA',
    milestonesDone: 'milestones completed',
    daysOverdue: 'days overdue',
    daysLeft: 'days left',
    noTargetSet: 'No target date set',
    notesPlaceholder: 'Optional notes...',
    namePlaceholder: 'Programme or milestone name',
    descriptionPlaceholder: 'Optional description...',
    weightedProgressHint:
      'Progress is the weighted average of milestone progress (completed milestones count as 100%).'
  },
  zh: {
    title: '项目里程碑',
    subtitle:
      '轻量级项目进度看板：里程碑、目标与实际日期对比，以及预计完成时间（ETA）。',
    newProgramme: '新建项目',
    editProgramme: '编辑项目',
    deleteProgramme: '删除项目',
    addMilestone: '添加里程碑',
    editMilestone: '编辑里程碑',
    refresh: '刷新',
    loading: '加载中...',
    loadError: '加载项目数据失败',
    saveError: '保存更改失败',
    noProgrammes: '暂无项目',
    noProgrammesHint: '新建第一个项目，开始跟踪里程碑和进度。',
    noMilestones: '该项目尚未设置里程碑。',
    name: '名称',
    description: '描述',
    startDate: '开始日期',
    targetDate: '目标日期',
    actualDate: '实际日期',
    notes: '备注',
    progress: '进度',
    weight: '权重',
    status: '状态',
    milestone: '里程碑',
    milestones: '里程碑',
    variance: '偏差',
    actions: '操作',
    edit: '编辑',
    delete: '删除',
    cancel: '取消',
    save: '保存',
    saving: '保存中...',
    confirmDelete: '确认删除',
    confirmDeleteProgramme: '确定删除此项目及其所有里程碑吗？此操作无法撤销。',
    confirmDeleteMilestone: '确定删除此里程碑吗？此操作无法撤销。',
    programmes: '项目数',
    overallProgress: '总体进度',
    completed: '已完成',
    overdue: '已逾期',
    inProgress: '进行中',
    onTrack: '正常推进',
    dueSoon: '即将到期',
    noTarget: '未设目标日期',
    empty: '未开始',
    completedCount: '个已完成',
    eta: '预计完成时间（ETA）',
    etaUnknown: '数据不足，暂无法估算完成时间',
    actualCompletion: '实际完成日期',
    daysRemaining: '天后完成',
    aheadBy: '比目标提前',
    behindBy: '比目标延后',
    onTarget: '与目标一致',
    days: '天',
    lateBy: '延期',
    earlyBy: '提前',
    onTime: '按时',
    targetLabel: '目标',
    startLabel: '开始',
    etaLabel: '预计完成',
    milestonesDone: '个里程碑已完成',
    daysOverdue: '天逾期',
    daysLeft: '天剩余',
    noTargetSet: '未设置目标日期',
    notesPlaceholder: '可选备注...',
    namePlaceholder: '项目或里程碑名称',
    descriptionPlaceholder: '可选描述...',
    weightedProgressHint:
      '进度按里程碑权重加权计算（已完成的里程碑按 100% 计）。'
  }
};

function getTranslator(context) {
  const locale = String(context?.locale || '').toLowerCase();
  const lang = locale.startsWith('zh') ? 'zh' : 'en';
  return (key) => STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const STATUS_COLORS = {
  completed: 'green',
  in_progress: 'blue',
  on_track: 'teal',
  due_soon: 'yellow',
  overdue: 'red',
  no_target: 'gray',
  empty: 'gray'
};

function statusLabel(status, t) {
  return {
    completed: t('completed'),
    in_progress: t('inProgress'),
    on_track: t('onTrack'),
    due_soon: t('dueSoon'),
    overdue: t('overdue'),
    no_target: t('noTarget'),
    empty: t('empty')
  }[status] || status;
}

function varianceText(days, t) {
  if (days === null || days === undefined) return '—';
  if (days === 0) return t('onTime');
  if (days > 0) return `${t('lateBy')} ${days} ${t('days')}`;
  return `${t('earlyBy')} ${-days} ${t('days')}`;
}

function etaInfo(summary, t) {
  const eta = summary?.eta || {};
  if (!eta.date) {
    return { text: t('etaUnknown'), color: 'gray' };
  }

  if (eta.basis === 'completed') {
    let text = `${t('actualCompletion')}: ${eta.date}`;
    if (eta.vs_target_days !== null && eta.vs_target_days !== undefined) {
      text += ` (${varianceText(eta.vs_target_days, t)})`;
    }
    return { text, color: 'green' };
  }

  const details = [];
  if (eta.days_remaining !== null && eta.days_remaining !== undefined) {
    details.push(`${eta.days_remaining} ${t('daysRemaining')}`);
  }
  if (eta.vs_target_days !== null && eta.vs_target_days !== undefined) {
    if (eta.vs_target_days < 0) {
      details.push(`${t('aheadBy')} ${-eta.vs_target_days} ${t('days')}`);
    } else if (eta.vs_target_days > 0) {
      details.push(`${t('behindBy')} ${eta.vs_target_days} ${t('days')}`);
    } else {
      details.push(t('onTarget'));
    }
  }

  let text = `${t('eta')}: ${eta.date}`;
  if (details.length) text += ` (${details.join(', ')})`;

  const color =
    eta.status === 'behind' ? 'orange' : eta.status === 'ahead' ? 'teal' : 'blue';
  return { text, color };
}

function extractError(error, fallback) {
  const data = error?.response?.data;
  if (data?.errors && Array.isArray(data.errors)) return data.errors.join('; ');
  if (typeof data?.detail === 'string') return data.detail;
  if (typeof data === 'string' && data) return data;
  return fallback;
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

// ---------------------------------------------------------------------------
// Small display components
// ---------------------------------------------------------------------------

function StatusBadge({ status, t }) {
  return h(
    M.Badge,
    { color: STATUS_COLORS[status] || 'gray', variant: 'light', size: 'sm' },
    statusLabel(status, t)
  );
}

function StatCard({ label, value, color, hint }) {
  return h(
    M.Paper,
    { withBorder: true, radius: 'md', p: 'md', shadow: 'xs' },
    h(
      M.Stack,
      { gap: 2 },
      h(M.Text, { size: 'xs', c: 'dimmed', tt: 'uppercase', fw: 600 }, label),
      h(
        M.Text,
        { size: '28px', fw: 700, c: color || undefined, lh: 1.2 },
        value
      ),
      hint ? h(M.Text, { size: 'xs', c: 'dimmed' }, hint) : null
    )
  );
}

// ---------------------------------------------------------------------------
// Programme modal
// ---------------------------------------------------------------------------

function ProgrammeModal({ opened, initial, onClose, onSave, t }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!opened) return;
    setName(initial?.name || '');
    setDescription(initial?.description || '');
    setStartDate(initial?.start_date || '');
    setTargetDate(initial?.target_date || '');
    setError(null);
    setSaving(false);
  }, [opened, initial]);

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(t('name'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        start_date: startDate || null,
        target_date: targetDate || null
      });
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  return h(
    M.Modal,
    {
      opened,
      onClose,
      title: initial ? t('editProgramme') : t('newProgramme'),
      centered: true,
      size: 'lg'
    },
    h(
      'form',
      { onSubmit: submit },
      h(
        M.Stack,
        { gap: 'sm' },
        error
          ? h(M.Alert, { color: 'red', variant: 'light' }, String(error))
          : null,
        h(M.TextInput, {
          label: t('name'),
          placeholder: t('namePlaceholder'),
          required: true,
          value: name,
          onChange: (e) => setName(e.currentTarget.value)
        }),
        h(M.Textarea, {
          label: t('description'),
          placeholder: t('descriptionPlaceholder'),
          autosize: true,
          minRows: 2,
          value: description,
          onChange: (e) => setDescription(e.currentTarget.value)
        }),
        h(
          M.Group,
          { grow: true, align: 'flex-start' },
          h(M.TextInput, {
            label: t('startDate'),
            type: 'date',
            value: startDate,
            onChange: (e) => setStartDate(e.currentTarget.value)
          }),
          h(M.TextInput, {
            label: t('targetDate'),
            type: 'date',
            value: targetDate,
            onChange: (e) => setTargetDate(e.currentTarget.value)
          })
        ),
        h(
          M.Group,
          { justify: 'flex-end', mt: 'sm' },
          h(M.Button, { variant: 'default', onClick: onClose }, t('cancel')),
          h(
            M.Button,
            { type: 'submit', loading: saving },
            saving ? t('saving') : t('save')
          )
        )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Milestone modal
// ---------------------------------------------------------------------------

function MilestoneModal({ opened, initial, onClose, onSave, t }) {
  const [name, setName] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [actualDate, setActualDate] = useState('');
  const [progress, setProgress] = useState(0);
  const [weight, setWeight] = useState(1);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!opened) return;
    setName(initial?.name || '');
    setTargetDate(initial?.target_date || '');
    setActualDate(initial?.actual_date || '');
    setProgress(initial?.progress ?? 0);
    setWeight(initial?.weight ?? 1);
    setNotes(initial?.notes || '');
    setError(null);
    setSaving(false);
  }, [opened, initial]);

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(t('name'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        target_date: targetDate || null,
        actual_date: actualDate || null,
        progress: Number(progress) || 0,
        weight: Number(weight) || 0,
        notes: notes.trim()
      });
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  return h(
    M.Modal,
    {
      opened,
      onClose,
      title: initial ? t('editMilestone') : t('addMilestone'),
      centered: true,
      size: 'lg'
    },
    h(
      'form',
      { onSubmit: submit },
      h(
        M.Stack,
        { gap: 'sm' },
        error
          ? h(M.Alert, { color: 'red', variant: 'light' }, String(error))
          : null,
        h(M.TextInput, {
          label: t('name'),
          placeholder: t('namePlaceholder'),
          required: true,
          value: name,
          onChange: (e) => setName(e.currentTarget.value)
        }),
        h(
          M.Group,
          { grow: true, align: 'flex-start' },
          h(M.TextInput, {
            label: t('targetDate'),
            type: 'date',
            value: targetDate,
            onChange: (e) => setTargetDate(e.currentTarget.value)
          }),
          h(M.TextInput, {
            label: t('actualDate'),
            type: 'date',
            value: actualDate,
            onChange: (e) => setActualDate(e.currentTarget.value)
          })
        ),
        h(
          M.Group,
          { grow: true, align: 'flex-start' },
          h(M.NumberInput, {
            label: `${t('progress')} (%)`,
            min: 0,
            max: 100,
            step: 5,
            value: actualDate ? 100 : progress,
            disabled: !!actualDate,
            onChange: (value) =>
              setProgress(value === '' ? 0 : Number(value) || 0)
          }),
          h(M.NumberInput, {
            label: t('weight'),
            min: 0,
            step: 0.5,
            value: weight,
            onChange: (value) =>
              setWeight(value === '' ? 0 : Number(value) || 0)
          })
        ),
        h(M.Textarea, {
          label: t('notes'),
          placeholder: t('notesPlaceholder'),
          autosize: true,
          minRows: 2,
          value: notes,
          onChange: (e) => setNotes(e.currentTarget.value)
        }),
        h(
          M.Group,
          { justify: 'flex-end', mt: 'sm' },
          h(M.Button, { variant: 'default', onClick: onClose }, t('cancel')),
          h(
            M.Button,
            { type: 'submit', loading: saving },
            saving ? t('saving') : t('save')
          )
        )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Confirm delete modal
// ---------------------------------------------------------------------------

function ConfirmModal({ opened, message, onClose, onConfirm, t }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (opened) {
      setBusy(false);
      setError(null);
    }
  }, [opened]);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
      setBusy(false);
    }
  };

  return h(
    M.Modal,
    {
      opened,
      onClose,
      title: t('confirmDelete'),
      centered: true,
      size: 'md'
    },
    h(
      M.Stack,
      { gap: 'sm' },
      error
        ? h(M.Alert, { color: 'red', variant: 'light' }, String(error))
        : null,
      h(M.Text, null, message),
      h(
        M.Group,
        { justify: 'flex-end' },
        h(M.Button, { variant: 'default', onClick: onClose }, t('cancel')),
        h(
          M.Button,
          { color: 'red', loading: busy, onClick: confirm },
          t('delete')
        )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Programme card
// ---------------------------------------------------------------------------

function ProgrammeCard({
  programme,
  t,
  staff,
  onEditProgramme,
  onDeleteProgramme,
  onAddMilestone,
  onEditMilestone,
  onDeleteMilestone
}) {
  const summary = programme.summary || {};
  const eta = etaInfo(summary, t);
  const milestones = programme.milestones || [];
  const progress = Math.max(0, Math.min(100, Number(summary.progress) || 0));
  const progressColor =
    summary.status === 'completed'
      ? 'green'
      : summary.status === 'overdue'
        ? 'red'
        : 'blue';

  const targetLine = (() => {
    if (summary.target_date) {
      let text = `${t('targetLabel')}: ${summary.target_date}`;
      if (summary.status !== 'completed' && summary.days_to_target !== null && summary.days_to_target !== undefined) {
        if (summary.days_to_target < 0) {
          text += ` (${-summary.days_to_target} ${t('daysOverdue')})`;
        } else {
          text += ` (${summary.days_to_target} ${t('daysLeft')})`;
        }
      }
      return text;
    }
    return t('noTargetSet');
  })();

  return h(
    M.Paper,
    { withBorder: true, radius: 'md', p: 'md', shadow: 'xs' },
    h(
      M.Stack,
      { gap: 'sm' },
      // Header
      h(
        M.Group,
        { justify: 'space-between', align: 'flex-start', wrap: 'wrap' },
        h(
          M.Box,
          { style: { flex: '1 1 320px', minWidth: 240 } },
          h(
            M.Group,
            { gap: 'sm', wrap: 'wrap' },
            h(M.Title, { order: 4, m: 0 }, programme.name),
            h(StatusBadge, { status: summary.status, t })
          ),
          programme.description
            ? h(
                M.Text,
                { size: 'sm', c: 'dimmed', mt: 4 },
                programme.description
              )
            : null
        ),
        staff
          ? h(
              M.Group,
              { gap: 'xs', wrap: 'wrap' },
              h(
                M.Button,
                {
                  size: 'xs',
                  variant: 'light',
                  onClick: () => onEditProgramme(programme)
                },
                t('edit')
              ),
              h(
                M.Button,
                {
                  size: 'xs',
                  variant: 'light',
                  color: 'red',
                  onClick: () => onDeleteProgramme(programme)
                },
                t('delete')
              ),
              h(
                M.Button,
                {
                  size: 'xs',
                  variant: 'light',
                  onClick: () => onAddMilestone(programme)
                },
                `+ ${t('addMilestone')}`
              )
            )
          : null
      ),

      // Progress
      h(
        M.Box,
        null,
        h(
          M.Group,
          { justify: 'space-between', mb: 4 },
          h(
            M.Text,
            { size: 'sm', fw: 600 },
            `${t('progress')}: ${progress}%`
          ),
          h(
            M.Text,
            { size: 'sm', c: 'dimmed' },
            `${summary.completed_count || 0} / ${summary.milestone_count || 0} ${t('milestonesDone')}`
          )
        ),
        h(M.Progress, { value: progress, color: progressColor, size: 'lg', radius: 'sm' })
      ),

      // Dates / ETA line
      h(
        M.Group,
        { gap: 'lg', wrap: 'wrap' },
        summary.start_date
          ? h(
              M.Text,
              { size: 'sm' },
              h('b', null, `${t('startLabel')}: `),
              summary.start_date
            )
          : null,
        h(
          M.Text,
          { size: 'sm' },
          h('b', null, summary.target_date ? '' : ''),
          targetLine
        ),
        h(
          M.Badge,
          { color: eta.color, variant: 'light', size: 'md', radius: 'sm' },
          eta.text
        )
      ),

      // Milestone table
      milestones.length === 0
        ? h(M.Text, { size: 'sm', c: 'dimmed' }, t('noMilestones'))
        : h(
            'div',
            { style: { overflowX: 'auto' } },
            h(
              M.Table,
              { highlightOnHover: true, striped: true, withTableBorder: true, verticalSpacing: 'xs' },
              h(
                M.Table.Thead,
                null,
                h(
                  M.Table.Tr,
                  null,
                  h(M.Table.Th, null, t('milestone')),
                  h(M.Table.Th, null, t('targetDate')),
                  h(M.Table.Th, null, t('actualDate')),
                  h(M.Table.Th, null, t('variance')),
                  h(M.Table.Th, { style: { width: 160 } }, t('progress')),
                  h(M.Table.Th, null, t('status')),
                  staff ? h(M.Table.Th, null, t('actions')) : null
                )
              ),
              h(
                M.Table.Tbody,
                null,
                milestones.map((m) =>
                  h(
                    M.Table.Tr,
                    { key: m.id },
                    h(
                      M.Table.Td,
                      null,
                      h(M.Text, { size: 'sm', fw: 500 }, m.name),
                      m.notes
                        ? h(M.Text, { size: 'xs', c: 'dimmed' }, m.notes)
                        : null
                    ),
                    h(
                      M.Table.Td,
                      null,
                      h(M.Text, { size: 'sm' }, m.target_date || '—')
                    ),
                    h(
                      M.Table.Td,
                      null,
                      h(M.Text, { size: 'sm' }, m.actual_date || '—')
                    ),
                    h(
                      M.Table.Td,
                      null,
                      h(
                        M.Text,
                        {
                          size: 'sm',
                          c:
                            m.variance_days > 0
                              ? 'red'
                              : m.variance_days < 0
                                ? 'green'
                                : 'dimmed'
                        },
                        varianceText(m.variance_days, t)
                      )
                    ),
                    h(
                      M.Table.Td,
                      null,
                      h(
                        M.Group,
                        { gap: 6, wrap: 'nowrap' },
                        h(M.Progress, {
                          value: m.progress,
                          color: m.status === 'completed' ? 'green' : m.status === 'overdue' ? 'red' : 'blue',
                          size: 'sm',
                          radius: 'sm',
                          style: { flex: 1, minWidth: 70 }
                        }),
                        h(M.Text, { size: 'xs', w: 36 }, `${m.progress}%`)
                      )
                    ),
                    h(
                      M.Table.Td,
                      null,
                      h(StatusBadge, { status: m.status, t })
                    ),
                    staff
                      ? h(
                          M.Table.Td,
                          null,
                          h(
                            M.Group,
                            { gap: 4, wrap: 'nowrap' },
                            h(
                              M.Button,
                              {
                                size: 'compact-xs',
                                variant: 'subtle',
                                onClick: () =>
                                  onEditMilestone(programme, m)
                              },
                              t('edit')
                            ),
                            h(
                              M.Button,
                              {
                                size: 'compact-xs',
                                variant: 'subtle',
                                color: 'red',
                                onClick: () =>
                                  onDeleteMilestone(programme, m)
                              },
                              t('delete')
                            )
                          )
                        )
                      : null
                  )
                )
              )
            )
          )
    )
  );
}

// ---------------------------------------------------------------------------
// Main dashboard
// ---------------------------------------------------------------------------

function MilestoneDashboard({ context }) {
  const t = useMemo(() => getTranslator(context), [context?.locale]);
  const staff = isStaffUser(context);
  const api = context.api;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [programmes, setProgrammes] = useState([]);

  const [programmeModal, setProgrammeModal] = useState({
    opened: false,
    editing: null
  });
  const [milestoneModal, setMilestoneModal] = useState({
    opened: false,
    programmeId: null,
    editing: null
  });
  const [deleteTarget, setDeleteTarget] = useState({
    opened: false,
    type: null,
    id: null,
    message: ''
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get(`${API_BASE}programmes/`);
      setProgrammes(response.data?.programmes || []);
    } catch (err) {
      setError(extractError(err, t('loadError')));
    } finally {
      setLoading(false);
    }
  }, [api, t]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const total = programmes.length;
    const completed = programmes.filter(
      (p) => p.summary?.status === 'completed'
    ).length;
    const overdue = programmes.filter(
      (p) => p.summary?.status === 'overdue'
    ).length;
    const overall = total
      ? Math.round(
          programmes.reduce(
            (sum, p) => sum + (Number(p.summary?.progress) || 0),
            0
          ) / total
        )
      : 0;
    return { total, completed, overdue, overall };
  }, [programmes]);

  const saveProgramme = async (payload) => {
    const editing = programmeModal.editing;
    if (editing) {
      await api.put(`${API_BASE}programmes/${editing.id}/`, payload);
    } else {
      await api.post(`${API_BASE}programmes/`, payload);
    }
    await load();
  };

  const saveMilestone = async (payload) => {
    const { programmeId, editing } = milestoneModal;
    if (editing) {
      await api.put(`${API_BASE}milestones/${editing.id}/`, payload);
    } else {
      await api.post(
        `${API_BASE}programmes/${programmeId}/milestones/`,
        payload
      );
    }
    await load();
  };

  const confirmDelete = async () => {
    const { type, id } = deleteTarget;
    if (type === 'programme') {
      await api.delete(`${API_BASE}programmes/${id}/`);
    } else if (type === 'milestone') {
      await api.delete(`${API_BASE}milestones/${id}/`);
    }
    await load();
  };

  return h(
    M.Stack,
    { gap: 'md', p: 'md' },
    // Heading
    h(
      M.Group,
      { justify: 'space-between', align: 'flex-start', wrap: 'wrap' },
      h(
        M.Box,
        null,
        h(M.Title, { order: 2, m: 0 }, t('title')),
        h(M.Text, { size: 'sm', c: 'dimmed', maw: 780, mt: 4 }, t('subtitle'))
      ),
      h(
        M.Group,
        { gap: 'xs' },
        h(
          M.Button,
          { variant: 'default', onClick: load, loading },
          t('refresh')
        ),
        staff
          ? h(
              M.Button,
              {
                onClick: () =>
                  setProgrammeModal({ opened: true, editing: null })
              },
              `+ ${t('newProgramme')}`
            )
          : null
      )
    ),

    error
      ? h(
          M.Alert,
          { color: 'red', title: t('loadError'), withCloseButton: true, onClose: () => setError(null) },
          String(error)
        )
      : null,

    // Stats
    h(
      M.SimpleGrid,
      { cols: { base: 1, xs: 2, md: 4 }, spacing: 'md' },
      h(StatCard, { label: t('programmes'), value: stats.total }),
      h(StatCard, {
        label: t('overallProgress'),
        value: `${stats.overall}%`,
        color: stats.overall >= 100 ? 'green' : 'blue',
        hint: t('weightedProgressHint')
      }),
      h(StatCard, {
        label: t('completed'),
        value: stats.completed,
        color: 'green'
      }),
      h(StatCard, {
        label: t('overdue'),
        value: stats.overdue,
        color: stats.overdue > 0 ? 'red' : undefined
      })
    ),

    // Body
    loading && programmes.length === 0
      ? h(
          M.Center,
          { mih: 200 },
          h(M.Stack, { align: 'center', gap: 'xs' }, h(M.Loader, null), h(M.Text, { size: 'sm', c: 'dimmed' }, t('loading')))
        )
      : programmes.length === 0
        ? h(
            M.Paper,
            { withBorder: true, radius: 'md', p: 'xl', ta: 'center' },
            h(M.Title, { order: 4 }, t('noProgrammes')),
            h(M.Text, { size: 'sm', c: 'dimmed', mt: 'xs' }, t('noProgrammesHint'))
          )
        : h(
            M.Stack,
            { gap: 'md' },
            programmes.map((programme) =>
              h(ProgrammeCard, {
                key: programme.id,
                programme,
                t,
                staff,
                onEditProgramme: (p) =>
                  setProgrammeModal({ opened: true, editing: p }),
                onDeleteProgramme: (p) =>
                  setDeleteTarget({
                    opened: true,
                    type: 'programme',
                    id: p.id,
                    message: t('confirmDeleteProgramme')
                  }),
                onAddMilestone: (p) =>
                  setMilestoneModal({
                    opened: true,
                    programmeId: p.id,
                    editing: null
                  }),
                onEditMilestone: (p, m) =>
                  setMilestoneModal({
                    opened: true,
                    programmeId: p.id,
                    editing: m
                  }),
                onDeleteMilestone: (p, m) =>
                  setDeleteTarget({
                    opened: true,
                    type: 'milestone',
                    id: m.id,
                    message: t('confirmDeleteMilestone')
                  })
              })
            )
          ),

    // Modals
    h(ProgrammeModal, {
      opened: programmeModal.opened,
      initial: programmeModal.editing,
      onClose: () => setProgrammeModal({ opened: false, editing: null }),
      onSave: saveProgramme,
      t
    }),
    h(MilestoneModal, {
      opened: milestoneModal.opened,
      initial: milestoneModal.editing,
      onClose: () =>
        setMilestoneModal({ opened: false, programmeId: null, editing: null }),
      onSave: saveMilestone,
      t
    }),
    h(ConfirmModal, {
      opened: deleteTarget.opened,
      message: deleteTarget.message,
      onClose: () =>
        setDeleteTarget({ opened: false, type: null, id: null, message: '' }),
      onConfirm: confirmDelete,
      t
    })
  );
}

export function getMilestoneDashboard(context) {
  return h(MilestoneDashboard, { context });
}
