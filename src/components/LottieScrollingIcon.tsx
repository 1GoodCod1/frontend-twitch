import { useLottie } from 'lottie-react';
import scrollingIconData from '../assets/lottie/scrolling-icon.json';

interface LottieScrollingIconProps {
  className?: string;
  size?: number;
  loop?: boolean;
}

export default function LottieScrollingIcon({ className = '', size = 56, loop = true }: LottieScrollingIconProps) {
  const options = {
    animationData: scrollingIconData as object,
    loop,
  };
  const { View } = useLottie(options);
  return (
    <div className={className} style={{ width: size, height: size }}>
      {View}
    </div>
  );
}
