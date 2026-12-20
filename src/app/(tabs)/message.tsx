import { GlassEmptyTab } from '@/components/ui/common/glass-empty-tab';
import { MessagesSquare } from 'lucide-react-native';

export default function MessageScreen() {
  return <GlassEmptyTab title="消息" subtitle="每一次回应，都值得期待" icon={MessagesSquare} message="暂时还没有消息" />;
}
