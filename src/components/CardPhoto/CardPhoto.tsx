import type { ReactNode } from 'react'
import { Image, View } from 'react-native'
import type { StyleProp, ViewStyle } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

type CardPhotoProps = {
  icon?: boolean
  // A data URI of the card's own photo, drawn over the placeholder
  uri?: string
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

// The photo area shared by every card in the app
export function CardPhoto({ icon = true, uri, style, children }: CardPhotoProps) {
  return (
    <View style={[styles.photo, style]}>
      <Image
        resizeMode='cover'
        source={
          icon
            ? require('../../../assets/png/illustrations/card-photo-placeholder.png')
            : require('../../../assets/png/illustrations/card-stripes.png')
        }
        style={styles.image}
      />
      {uri ? <Image resizeMode='cover' source={{ uri }} style={styles.image} /> : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create(() => ({
  photo: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  image: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%'
  }
}))
