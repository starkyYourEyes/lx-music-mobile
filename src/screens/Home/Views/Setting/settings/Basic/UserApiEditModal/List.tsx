import { useMemo, useRef, useState, type ReactElement } from 'react'
import { FlatList, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { SettingRow } from '@/components/ui/SettingRow'
import { Sheet } from '@/components/ui/Sheet'
import Text from '@/components/ui/Text'
import { font, size, space } from '@/components/ui/tokens'
import { removeUserApi, setUserApiAllowShowUpdateAlert } from '@/core/userApi'
import { GITHUB_USER_API_REPOS, formatGitHubUserApiName, type GitHubUserApiRepo } from '@/core/userApiSync/repos'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useUserApiList } from '@/store/userApi'
import { confirmDialog, toast } from '@/utils/tools'
import { getDefaultExpandedGroups, getManagementRows, groupSourcesByRepository, type SourceGroupKey } from '../../Source/useSources'
import { runRepositoryAction, type RepositoryAction } from './action'

const scriptMeta = (item: LX.UserApi.UserApiInfo) => [
  item.version && (/^\d/.test(item.version) ? 'v' + item.version : item.version), item.author,
].filter(Boolean).join(' · ')

function ScriptDetails({ item, close }: { item: LX.UserApi.UserApiInfo, close: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const name = formatGitHubUserApiName(item.name, item.remote)
  const remove = async() => {
    const confirmed = await confirmDialog({
      message: t('user_api_remove_tip', { name }),
      confirmButtonText: t('delete'),
      danger: true,
    })
    if (!confirmed) return
    try {
      await removeUserApi([item.id])
      close()
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'long')
    }
  }
  return <Sheet title={name} onClose={close}>
    <ScrollView style={styles.details}>
      {scriptMeta(item) ? <Text size={font.secondary} color={theme['c-text-sub']} style={styles.note}>{scriptMeta(item)}</Text> : null}
      {item.description ? <Text size={font.secondary} color={theme['c-text-sub']} style={styles.note}>{item.description}</Text> : null}
      <SettingRow title={t('user_api_allow_show_update_alert')} control={{
        type: 'switch', value: item.allowShowUpdateAlert, onChange: enabled => { void setUserApiAllowShowUpdateAlert(item.id, enabled) },
      }} />
      <TouchableOpacity style={styles.remove} accessibilityRole="button" onPress={() => { void remove() }}>
        <Icon name="remove" rawSize={size.icon} color={theme['c-danger']} />
        <Text size={font.title} color={theme['c-danger']}>{t('delete')}</Text>
      </TouchableOpacity>
    </ScrollView>
  </Sheet>
}

export default ({ onBusyChange, children }: { onBusyChange: (busy: boolean) => void, children: ReactElement }) => {
  const userApiList = useUserApiList()
  const apiSource = useSettingValue('common.apiSource')
  const theme = useTheme()
  const t = useI18n()
  const groups = useMemo(() => groupSourcesByRepository(userApiList), [userApiList])
  const [expandedGroups, setExpandedGroups] = useState(() => getDefaultExpandedGroups(groups, apiSource))
  const rows = useMemo(() => getManagementRows(groups, expandedGroups), [groups, expandedGroups])
  const [scriptId, setScriptId] = useState<string | null>(null)
  const selected = userApiList.find(item => item.id === scriptId)
  const running = useRef(false)
  const [operation, setOperation] = useState<{ key: string, action: RepositoryAction } | null>(null)
  const [result, setResult] = useState<{ key: SourceGroupKey, message: string } | null>(null)

  const toggleGroup = (key: SourceGroupKey) => {
    setExpandedGroups(previous => previous.includes(key) ? previous.filter(group => group !== key) : [...previous, key])
  }
  const handleRepository = async(repo: GitHubUserApiRepo, action: RepositoryAction) => {
    if (running.current) return
    running.current = true
    onBusyChange(true)
    setExpandedGroups(previous => previous.includes(repo.key) ? previous : [...previous, repo.key])
    setOperation({ key: repo.key, action })
    setResult(null)
    try {
      const message = await runRepositoryAction(repo, action, t)
      if (message) {
        setResult({ key: repo.key, message })
        toast(message, 'long')
      }
    } finally {
      running.current = false
      setOperation(null)
      onBusyChange(false)
    }
  }

  return <>
    <FlatList style={styles.grow} data={rows} keyExtractor={row => row.id} ListFooterComponent={children}
      getItemLayout={(_, index) => ({ index, length: size.row, offset: size.row * index })} keyboardShouldPersistTaps="handled"
      renderItem={({ item: row }) => {
        if (row.type === 'empty') {
          return <View style={styles.row}><Text size={font.secondary} color={theme['c-text-sub']} numberOfLines={2}>{t(row.key === 'other' ? 'user_api_empty' : 'user_api_github_repo_empty')}</Text></View>
        }
        if (row.type === 'script') {
          const script = row.script
          const active = script.id === apiSource
          const name = formatGitHubUserApiName(script.name, script.remote)
          const meta = scriptMeta(script)
          return <TouchableOpacity style={[styles.row, { backgroundColor: theme[active ? 'c-surface-2' : 'c-surface-1'] }]}
            accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: active, disabled: !!operation }}
            disabled={!!operation} onPress={() => { setScriptId(script.id) }}>
            <View style={styles.grow}>
              <Text size={font.title} color={theme[active ? 'c-accent' : 'c-text']} numberOfLines={1} ellipsizeMode="middle">{name}</Text>
              {meta ? <Text size={font.secondary} color={theme['c-text-sub']} numberOfLines={1}>{meta}</Text> : null}
            </View>
            <Icon name="chevron-right" rawSize={size.iconSmall} color={theme['c-text-sub']} />
          </TouchableOpacity>
        }
        const repo = GITHUB_USER_API_REPOS.find(repo => repo.key === row.key)
        const groupName = repo?.label ?? t('user_api_github_local_group')
        const busy = operation?.key === row.key
        return <View style={styles.row}>
          <TouchableOpacity style={styles.toggle} accessibilityRole="button" accessibilityState={{ expanded: row.expanded, disabled: busy }}
            disabled={busy} onPress={() => { toggleGroup(row.key) }}>
            <Icon name="chevron-right" rawSize={size.iconSmall} color={theme['c-text-sub']} style={row.expanded && styles.expanded} />
            <Text size={font.title} numberOfLines={1} style={[styles.grow, styles.bold]} color={theme['c-text']}>{groupName} ({row.count})</Text>
          </TouchableOpacity>
          {repo && (['test', 'update'] as const).map(action => {
            const label = action === 'test'
              ? t(busy && operation.action === action ? 'user_api_github_testing' : 'user_api_github_repo_test')
              : t(busy && operation.action === action ? 'user_api_github_importing' : 'user_api_github_repo_update')
            return <TouchableOpacity key={action} accessibilityRole="button" accessibilityLabel={groupName + ' · ' + label}
              disabled={!!operation} accessibilityState={{ disabled: !!operation }} style={styles.action}
              onPress={() => { void handleRepository(repo, action) }}>
              <Text size={font.secondary} color={theme[operation ? 'c-text-sub' : 'c-text']} style={styles.medium} numberOfLines={1}>{label}</Text>
            </TouchableOpacity>
          })}
        </View>
      }} />
    {result && expandedGroups.includes(result.key) && <ScrollView style={styles.result}>
      <Text selectable size={font.secondary} color={theme['c-text']} style={styles.note}>{result.message}</Text>
    </ScrollView>}
    {selected && <ScriptDetails item={selected} close={() => { setScriptId(null) }} />}
  </>
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  bold: { fontWeight: font.bold },
  row: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, gap: space.small },
  toggle: { flex: 1, height: size.row, flexDirection: 'row', alignItems: 'center', gap: space.small },
  medium: { fontWeight: font.medium },
  action: { minWidth: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  expanded: { transform: [{ rotate: '90deg' }] },
  result: { maxHeight: '30%', flexGrow: 0 },
  details: { flexGrow: 0, marginBottom: space.medium },
  remove: { minHeight: size.setting, flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingHorizontal: space.gutter },
  note: { paddingHorizontal: space.gutter, paddingBottom: space.small },
})
