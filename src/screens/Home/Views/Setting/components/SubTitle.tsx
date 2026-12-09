import { memo } from 'react'

import { View, type TextStyle } from 'react-native'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'

export default memo(({ title, titleStyle, children }: {
  title: string
  titleStyle?: TextStyle
  children: React.ReactNode | React.ReactNode[]
}) => {
  return (
    <View style={styles.container}>
      <Text style={[styles.title, titleStyle]}>{title}</Text>
      {children}
    </View>
  )
})


const styles = createStyle({
  container: {
    paddingLeft: 20,
    marginBottom: 24,
  },
  title: {
    marginLeft: 0,
    fontWeight: '500',
    marginBottom: 10,
    // lineHeight: 16,
  },
})
