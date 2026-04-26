import { useEffect, useState, type ComponentType } from 'react';

interface LottieScrollingIconProps {
  className?: string;
  size?: number;
  loop?: boolean;
}

type LottiePlayer = ComponentType<{ animationData: object; loop?: boolean }>;

export default function LottieScrollingIcon({ className = '', size = 56, loop = true }: LottieScrollingIconProps) {
  const [Player, setPlayer] = useState<LottiePlayer | null>(null);
  const [data, setData] = useState<object | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      import('lottie-react'),
      import('../assets/lottie/scrolling-icon.json'),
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
