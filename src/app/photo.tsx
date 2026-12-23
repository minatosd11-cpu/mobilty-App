import { router, useLocalSearchParams } from 'expo-router';
import { PhotoCapture } from '../components/PhotoCapture';

export default function PhotoScreen() {
  const { view } = useLocalSearchParams<{ view: 'side' | 'back' }>();
  return <PhotoCapture view={view} onClose={() => router.back()} />;
}
