import { WorkerProvider } from '@/hooks/useWorker'
import RootStack from '@/navigation/RootStack'

export default function App() {
  return (
    <WorkerProvider>
      <RootStack />
    </WorkerProvider>
  )
}
