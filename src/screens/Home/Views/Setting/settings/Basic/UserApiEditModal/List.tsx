import { useCallback, useMemo, useRef, useState } from 'react'
import Text from '@/components/common/Text'
import { View, TouchableOpacity, SectionList } from 'react-native'
import { confirmDialog, createStyle, toast } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { useUserApiList } from '@/store/userApi'
import { useSettingValue } from '@/store/setting/hook'
import { removeUserApi, setUserApiAllowShowUpdateAlert } from '@/core/userApi'
import { BorderRadius } from '@/theme'
import CheckBox from '@/components/common/CheckBox'
import { Icon } from '@/components/common/Icon'
import Button from '../../../components/Button'
import { GITHUB_USER_API_REPOS, formatGitHubUserApiName, type GitHubUserApiRepo } from '@/core/userApiSync/repos'
import { getDefaultExpandedGroups, groupSourcesByRepository, type SourceGroupKey } from '../../Source/useSources'
import { runRepositoryAction, type RepositoryAction } from './action'

const formatVersionName = (version: string) => {
  return /^\d/.test(version) ? `v${version}` : version
}
const ListItem = ({ item, activeId, disabled, onRemove, onChangeAllowShowUpdateAlert }: {
  item: LX.UserApi.UserApiInfo
  activeId: string
  disabled: boolean
  onRemove: (id: string, name: string) => void
  onChangeAllowShowUpdateAlert: (id: string, enabled: boolean) => void
}) => {
  const theme = useTheme()
  const t = useI18n()
  const name = formatGitHubUserApiName(item.name, item.remote)
  const changeAllowShowUpdateAlert = (check: boolean) => {
    onChangeAllowShowUpdateAlert(item.id, check)
  }
  const handleRemove = () => {
    onRemove(item.id, name)
  }

  return (
    <View style={{ ...styles.listItem, backgroundColor: activeId == item.id ? theme['c-primary-background-active'] : 'transparent' }}>
      <View style={styles.listItemLeft}>
        <Text size={14}>
          {name}
          {
            item.version ? (
              <Text size={12} color={theme['c-font-label']}>{ '   ' + formatVersionName(item.version) }</Text>
            ) : null
          }
          {
            item.author ? (
              <Text size={12} color={theme['c-font-label']}>{ '   ' + item.author }</Text>
            ) : null
          }
        </Text>
        {
          item.description ? (
            <Text size={12} color={theme['c-font-label']}>{item.description}</Text>
          ) : null
        }
        <CheckBox disabled={disabled} check={item.allowShowUpdateAlert} label={t('user_api_allow_show_update_alert')} onChange={changeAllowShowUpdateAlert} size={0.86} />
      </View>
      <View style={styles.listItemRight}>
        <TouchableOpacity disabled={disabled} style={styles.btn} onPress={handleRemove}>
          <Icon name="close" color={theme['c-button-font']} />
        </TouchableOpacity>
      </View>
    </View>
  )
}

export default ({ onBusyChange, children }: { onBusyChange: (busy: boolean) => void, children: React.ReactElement }) => {
  const userApiList = useUserApiList()
  const apiSource = useSettingValue('common.apiSource')
  const theme = useTheme()
  const t = useI18n()
  const groups = useMemo(() => groupSourcesByRepository(userApiList), [userApiList])
  const [expandedGroups, setExpandedGroups] = useState(() => getDefaultExpandedGroups(groups, apiSource))
  const sections = groups.map(({ key, items }) => {
    const expanded = expandedGroups.includes(key)
    return { key, expanded, count: items.length, data: expanded ? items : [], repo: GITHUB_USER_API_REPOS.find(repo => repo.key == key) }
  })
  const running = useRef(false)
  const [operation, setOperation] = useState<{ key: string, action: RepositoryAction } | null>(null)
  const [result, setResult] = useState<{ key: string, message: string } | null>(null)

  const toggleGroup = (key: SourceGroupKey) => {
    setExpandedGroups(previous => previous.includes(key) ? previous.filter(group => group != key) : [...previous, key])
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

  const handleRemove = useCallback(async(id: string, name: string) => {
    const confirm = await confirmDialog({
      message: global.i18n.t('user_api_remove_tip', { name }),
      cancelButtonText: global.i18n.t('cancel_button_text_2'),
      confirmButtonText: global.i18n.t('confirm_button_text'),
      bgClose: false,
    })
    if (!confirm) return
    await removeUserApi([id]).catch((error: Error) => { toast(error.message, 'long') })
  }, [])
  const handleChangeAllowShowUpdateAlert = useCallback((id: string, enabled: boolean) => {
    void setUserApiAllowShowUpdateAlert(id, enabled)
  }, [])

  return (
    <SectionList style={styles.scrollView} contentContainerStyle={styles.listContent} sections={sections} keyExtractor={item => item.id} ListFooterComponent={children}
      keyboardShouldPersistTaps="always" stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section: { key, repo, count, expanded } }) => <View style={styles.section}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.groupTitle} accessibilityRole="button" accessibilityState={{ expanded, disabled: operation?.key == key }}
            disabled={operation?.key == key} onPress={() => { toggleGroup(key) }}>
            <Text>{expanded ? '▾' : '▸'} {repo?.label ?? t('user_api_github_local_group')} ({count})</Text>
          </TouchableOpacity>
          {repo && <>
            <Button size={13} disabled={!!operation} onPress={() => { void handleRepository(repo, 'test') }}>
              {t(operation?.key == key && operation.action == 'test' ? 'user_api_github_testing' : 'user_api_github_repo_test')}
            </Button>
            <Button size={13} disabled={!!operation} onPress={() => { void handleRepository(repo, 'update') }}>
              {t(operation?.key == key && operation.action == 'update' ? 'user_api_github_importing' : 'user_api_github_repo_update')}
            </Button>
          </>}
        </View>
        {expanded && !count && <Text size={13} color={theme['c-font-label']}>{t(repo ? 'user_api_github_repo_empty' : 'user_api_empty')}</Text>}
        {expanded && result?.key == key && <Text size={13} selectable>{result.message}</Text>}
      </View>}
      renderItem={({ item }) => <ListItem item={item} activeId={apiSource} disabled={!!operation}
        onRemove={handleRemove} onChangeAllowShowUpdateAlert={handleChangeAllowShowUpdateAlert} />} />
  )
}


const styles = createStyle({
  scrollView: {
    flex: 1,
    marginBottom: 10,
  },
  listContent: {
    paddingHorizontal: 15,
  },
  section: {
    marginVertical: 6,
    gap: 4,
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  groupTitle: {
    flexGrow: 1,
    minHeight: 44,
    justifyContent: 'center',
    marginRight: 5,
  },
  listItem: {
    padding: 10,
    borderRadius: BorderRadius.normal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listItemLeft: {
    paddingRight: 10,
    flex: 1,
    gap: 2,
  },
  listItemRight: {
    flex: 0,
    // backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  // btns: {
  //   padding: 5,
  // },
  btn: {
    padding: 10,
    // backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
})


