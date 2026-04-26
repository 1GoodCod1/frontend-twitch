import { useEffect, useState, type ComponentType } from 'react';

interface LottieLoadingIconProps {
  className?: string;
  size?: number;
  loop?: boolean;
}

type LottiePlayer = ComponentType<{ animationData: object; loop?: boolean }>;

export default function LottieLoadingIcon({ className = '', size = 120, loop = true }: LottieLoadingIconProps) {
  const [Player, setPlayer] = useState<LottiePlayer | null>(null);
  const [data, setData] = useState<object | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      import('lottie-react'),
      import('../assets/lottie/loading-icon.json'),
    ]).then(([mod, json]) => {
      if (!mounted) return;
      setPlayer(() => mod.default as LottiePlayer);
      setData((json.default ?? json) as object);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className={className} style={{ width: size, height: size }}>
      {Player && data ? <Player animationData={data} loop={loop} /> : null}
    </div>
  );
}
