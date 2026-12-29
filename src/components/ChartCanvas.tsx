import { useEffect, useRef } from 'preact/hooks';
import { Chart, LineController, PieController, type ChartData, type ChartOptions } from 'chart.js';

Chart.register(LineController, PieController);

function canvas<T extends 'line' | 'pie'>(type: T) {
  return function ChartCanvas({data, options}: {data: ChartData<T>; options: ChartOptions<T>}) {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
      const chart = new Chart<T>(ref.current!, {type, data, options});
      return () => chart.destroy();
    }, [data, options]);
    return <canvas role="img" ref={ref} />;
  };
}
export const Line = canvas('line');
export const Pie = canvas('pie');
