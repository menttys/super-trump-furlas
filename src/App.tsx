import { Inter_400Regular } from '@expo-google-fonts/inter'
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono'
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk'
import { useFonts } from 'expo-font'

import { Toast } from '@/components/Toast'
import { WorkerProvider } from '@/hooks/useWorker'
import RootStack from '@/navigation/RootStack'
import { theme } from '@/styles/theme'

export default function App() {
  const [loaded] = useFonts({
    [theme.fonts.display]: SpaceGrotesk_700Bold,
    [theme.fonts.body]: Inter_400Regular,
    [theme.fonts.mono]: JetBrainsMono_400Regular
  })

  if (!loaded) return null

  return (
    <WorkerProvider>
      <RootStack />
      <Toast />
    </WorkerProvider>
  )
}
