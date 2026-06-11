import { useState, useEffect } from 'react';

interface CountdownProps {
  targetDate: string;
}

export default function Countdown({ targetDate }: CountdownProps) {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    expired: false
  });

  useEffect(() => {
    const calculateTime = () => {
      const difference = +new Date(targetDate) - +new Date();
      
      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: true });
        return;
      }

      setTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
        expired: false
      });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);

    return () => clearInterval(interval);
  }, [targetDate]);

  const TimeBlock = ({ value, label }: { value: number; label: string }) => (
    <div className="flex flex-col items-center bg-gray-900/80 backdrop-blur-md rounded-xl border border-amber-500/20 px-3 py-2 sm:px-5 sm:py-4 w-16 sm:w-24 shadow-lg shadow-black/40">
      <span className="text-2xl sm:text-4xl font-mono font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-200">
        {value.toString().padStart(2, '0')}
      </span>
      <span className="text-[10px] sm:text-xs font-medium tracking-wider text-gray-400 uppercase mt-1">
        {label}
      </span>
    </div>
  );

  if (timeLeft.expired) {
    return (
      <div className="bg-red-950/20 text-red-400 border border-red-500/30 rounded-lg py-3 px-6 font-medium text-center">
        ⏳ O tempo para inscrições encerrou! Aguardando sorteio administrativo.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="text-[11px] sm:text-xs text-amber-400 uppercase font-bold tracking-widest flex items-center gap-1">
        <span className="animate-pulse inline-block w-2 h-2 rounded-full bg-amber-500"></span>
        Contagem Regressiva para o Sorteio
      </div>
      <div className="flex justify-center items-center gap-2 sm:gap-4 mt-1">
        <TimeBlock value={timeLeft.days} label="Dias" />
        <span className="text-xl sm:text-2xl font-bold font-mono text-amber-500/60 animate-pulse">:</span>
        <TimeBlock value={timeLeft.hours} label="Horas" />
        <span className="text-xl sm:text-2xl font-bold font-mono text-amber-500/60 animate-pulse">:</span>
        <TimeBlock value={timeLeft.minutes} label="Minutos" />
        <span className="text-xl sm:text-2xl font-bold font-mono text-amber-500/60 animate-pulse">:</span>
        <TimeBlock value={timeLeft.seconds} label="Segundos" />
      </div>
    </div>
  );
}
