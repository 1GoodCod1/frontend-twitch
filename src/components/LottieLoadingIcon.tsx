import { useLottie } from 'lottie-react';
import loadingIconData from '../assets/lottie/loading-icon.json';

interface LottieLoadingIconProps {
  className?: string;
  size?: number;
  loop?: boolean;
}

export default function LottieLoadingIcon({ className = '', size = 120, loop = true }: LottieLoadingIconProps) {
  const options = {
    animationData: loadingIconData as object,
    loop,
  };
  const { View } = useLottie(options);
  return (
    <div className={className} style={{ width: size, height: size }}>
      {View}
    </div>
  );
}
