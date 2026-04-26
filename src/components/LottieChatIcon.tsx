import { useEffect, useState, type ComponentType } from 'react';

interface LottieChatIconProps {
  className?: string;
  size?: number;
  loop?: boolean;
}

type LottiePlayer = ComponentType<{ animationData: object; loop?: boolean }>;

export default function LottieChatIcon({ className = '', size = 48, loop = true }: LottieChatIconProps) {
  const [Player, setPlayer] = useState<LottiePlayer | null>(null);
  const [data, setData] = useState<object | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      import('lottie-react'),
      import('../assets/lottie/chat-icon.json'),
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
