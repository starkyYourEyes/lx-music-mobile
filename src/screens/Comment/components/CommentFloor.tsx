import { memo, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Image from '@/components/common/Image'
import { Icon } from '@/components/common/Icon'
import { font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { commentPreview, type Comment } from '../utils'
import CommentImage from './CommentImage'
import CommentText from './CommentText'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const defaultUser = require('@/resources/images/defaultUser.jpg')

function Preview({ text }: { text: string }) {
  const [excerpt, setExcerpt] = useState<string>()
  return <View style={styles.excerpt}>
    <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.measure}>
      <Text size={font.title} numberOfLines={2} onTextLayout={({ nativeEvent }) => { setExcerpt(commentPreview(nativeEvent.lines)) }}>{text}</Text>
    </View>
    <Text selectable size={font.title} numberOfLines={2}>{excerpt ?? text}</Text>
  </View>
}

const CommentFloor = memo(({ comment, onOpen, onClose, showAvatar = true }: {
  comment: Comment
  showAvatar?: boolean
  onOpen?: () => void
  onClose?: () => void
}) => {
  const t = useI18n()
  const theme = useTheme()
  const [failed, setFailed] = useState<string | number>()
  const secondary = theme['c-text-sub']
  return <View>
    <View style={styles.row}>
      {showAvatar ? <Image url={comment.avatar && failed != comment.avatar ? comment.avatar : defaultUser} style={styles.avatar} onError={setFailed} /> : <View style={styles.avatar} />}
      <View style={styles.body}>
        <View style={styles.meta}>
          <Text selectable numberOfLines={1} size={font.title} style={styles.name}>{comment.userName}</Text>
          {comment.likedCount != null && <View style={styles.likes}>
            <Icon name="thumbs-up" rawSize={size.iconSmall} color={secondary} />
            <Text numberOfLines={1} size={font.caption} color={secondary}>{comment.likedCount}</Text>
          </View>}
        </View>
        <Text numberOfLines={1} size={font.caption} color={secondary}>
          {[comment.timeStr, comment.location && t('location', { location: comment.location })].filter(Boolean).join(' · ')}
        </Text>
        {onOpen
          ? <View style={styles.preview}>
              <Preview text={comment.text} />
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('comment_show_text')} style={styles.details} onPress={onOpen}>
                {comment.images?.length ? <Icon name="album" rawSize={size.iconSmall} color={secondary} /> : null}
                {comment.reply?.length ? <Icon name="comment" rawSize={size.iconSmall} color={secondary} /> : null}
                <Icon name="chevron-right" rawSize={size.iconSmall} color={secondary} />
              </TouchableOpacity>
            </View>
          : <>
              {onClose ? <Text selectable size={font.title} style={styles.text}>{comment.text}</Text> : <CommentText text={comment.text} />}
              {comment.images?.map((url, index) => <CommentImage key={index} url={url} />)}
              {onClose && <TouchableOpacity accessibilityRole="button" style={styles.toggle} onPress={onClose}>
                <Text size={font.secondary} color={theme['c-accent']}>{t('comment_hide_text')}</Text>
              </TouchableOpacity>}
            </>}
      </View>
    </View>
    {!onOpen && comment.reply?.map((reply, i) => <View key={reply.id ?? i} style={[styles.reply, { borderColor: theme['c-divider'] }]}>
      <CommentFloor comment={reply} />
    </View>)}
  </View>
})

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.medium },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  body: { flex: 1, minWidth: 0 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.small },
  name: { flex: 1, minWidth: 0 },
  likes: { flexDirection: 'row', alignItems: 'center', gap: space.tiny },
  preview: { flexDirection: 'row', alignItems: 'center' },
  excerpt: { flex: 1, minWidth: 0 },
  measure: { position: 'absolute', left: 0, right: 0, opacity: 0 },
  details: { flexDirection: 'row', minWidth: size.touch, minHeight: size.touch, alignItems: 'center', justifyContent: 'center', gap: space.tiny },
  text: { marginTop: space.small },
  toggle: { minHeight: size.touch, alignSelf: 'flex-start', justifyContent: 'center' },
  reply: { marginTop: space.medium, paddingTop: space.medium, paddingLeft: space.medium, borderTopWidth: StyleSheet.hairlineWidth },
})
export default CommentFloor
