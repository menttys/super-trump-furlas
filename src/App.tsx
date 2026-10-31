import { WorkerProvider } from '@/hooks/useWorker'
import TabNavigator from '@/navigation/TabNavigator'

export default function App() {
  return (
    <WorkerProvider>
      <TabNavigator />
    </WorkerProvider>
  )
}
