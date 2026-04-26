import { useLottie } from 'lottie-react';
import chatIconData from '../assets/lottie/chat-icon.json';

interface LottieChatIconProps {
  className?: string;
  size?: number;
  loop?: boolean;
}

export default function LottieChatIcon({ className = '', size = 48, loop = true }: LottieChatIconProps) {
  const options = {
    animationData: chatIconData as object,
    loop,
  };
  const { View } = useLottie(options);
  return (
    <div className={className} style={{ width: size, height: size }}>
      {View}
    </div>
  );
}
