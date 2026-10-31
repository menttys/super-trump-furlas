import type { ReactNode } from 'react'
import { View } from 'react-native'
import type { StyleProp, ViewStyle } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { Stripes } from './Stripes'

type CardPhotoProps = {
  // Show the person placeholder icon; off for cards too small to carry it
  icon?: boolean
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

// The striped photo area shared by every card in the app
export function CardPhoto({ icon = true, style, children }: CardPhotoProps) {
  return (
    <View style={[styles.photo, style]}>
      <Stripes />
      {icon && (
        <>
          <View style={styles.head} />
          <View style={styles.body} />
        </>
      )}
      {children}
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  photo: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  head: {
    width: 26,
    height: 26,
    borderWidth: theme.borderWidths.lg,
    borderColor: theme.colors.placeholderIcon,
    borderRadius: theme.radii.pill
  },
  body: {
    width: 50,
    height: 22,
    marginTop: 6,
    borderWidth: theme.borderWidths.lg,
    borderBottomWidth: 0,
    borderColor: theme.colors.placeholderIcon,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25
  }
}))
