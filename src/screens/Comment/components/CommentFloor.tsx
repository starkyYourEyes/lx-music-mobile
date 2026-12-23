import { memo, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Image from '@/components/common/Image'
import { Icon } from '@/components/common/Icon'
import { font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { type Comment } from '../utils'
import CommentImage from './CommentImage'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const defaultUser = require('@/resources/images/defaultUser.jpg')

const textSize = font.title - 1

function Head({ comment, avatar, children }: { comment: Comment, avatar: boolean, children: React.ReactNode }) {
  const t = useI18n()
  const theme = useTheme()
  const [failed, setFailed] = useState<string | number>()
  const color = theme['c-text-sub']
  const meta = [
    // The second does not matter to anybody.
    comment.timeStr?.replace(/(\d\d:\d\d):\d\d$/, '$1'),
    comment.location && t('location', { location: comment.location }),
  ].filter(Boolean).join(' · ')
  return <View style={styles.row}>
    {avatar ? <Image url={comment.avatar && failed != comment.avatar ? comment.avatar : defaultUser} style={styles.avatar} onError={setFailed} /> : <View style={styles.avatar} />}
    <View style={styles.body}>
      <View style={styles.line}>
        <Text numberOfLines={1} size={font.secondary} color={color} style={styles.name}>{comment.userName}</Text>
        {comment.likedCount != null && <View style={styles.likes}>
          <Icon name="thumbs-up" rawSize={size.iconSmall} color={color} />
          <Text numberOfLines={1} size={font.caption} color={color}>{comment.likedCount}</Text>
        </View>}
      </View>
      {meta ? <Text numberOfLines={1} size={font.caption} color={color} style={styles.meta}>{meta}</Text> : null}
      {children}
    </View>
  </View>
}

/** A comment in the list: its first lines, and what else there is once it is opened. */
export const CommentRow = memo(({ comment, showAvatar, onOpen }: { comment: Comment, showAvatar: boolean, onOpen: (comment: Comment) => void }) => {
  const t = useI18n()
  const theme = useTheme()
  const more = [comment.images?.length && t('comment_images'), comment.reply?.length && t('comment_replies', { num: comment.reply.length })].filter(Boolean).join(' · ')
  return <TouchableOpacity accessibilityRole="button" style={styles.preview} onPress={() => { onOpen(comment) }}>
    <Head comment={comment} avatar={showAvatar}>
      <Text size={textSize} numberOfLines={5}>{comment.text?.trim()}</Text>
      {more ? <View style={styles.likes}>
        <Text size={font.secondary} style={styles.more}>{more}</Text>
        <Icon name="chevron-right" rawSize={size.iconSmall} color={theme['c-text-sub']} />
      </View> : null}
    </Head>
  </TouchableOpacity>
})

/** A comment on its own page, with everything that belongs to it. */
export default function CommentFloor({ comment }: { comment: Comment }) {
  const t = useI18n()
  const theme = useTheme()
  return <>
    <Head comment={comment} avatar>
      <Text selectable size={textSize}>{comment.text?.trim()}</Text>
      {comment.images?.map((url, index) => <CommentImage key={index} url={url} />)}
    </Head>
    {comment.reply?.length ? <View style={[styles.replies, { borderTopColor: theme['c-divider'] }]}>
      <Text size={font.secondary} color={theme['c-text-sub']} style={styles.more}>{t('comment_replies', { num: comment.reply.length })}</Text>
      {comment.reply.map((reply, index) => <CommentFloor key={reply.id ?? index} comment={reply} />)}
    </View> : null}
  </>
}

const styles = StyleSheet.create({
  preview: { paddingHorizontal: space.gutter, paddingVertical: space.medium },
  row: { flexDirection: 'row', gap: space.medium },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  body: { flex: 1, minWidth: 0, gap: space.tiny },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.small },
  name: { flex: 1, minWidth: 0, fontWeight: font.medium },
  likes: { flexDirection: 'row', alignItems: 'center', gap: space.tiny },
  // Belongs to the name, not to what follows.
  meta: { marginTop: -space.tiny, marginBottom: space.tiny },
  more: { fontWeight: font.medium },
  replies: { marginTop: space.gutter, paddingTop: space.gutter, gap: space.gutter, borderTopWidth: StyleSheet.hairlineWidth },
})
