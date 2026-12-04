import { DesktopOnlyGate } from './ui/DesktopOnlyGate';
import { ObservatoryApp } from './app/ObservatoryApp';

export function App() {
  return (
    <DesktopOnlyGate>
      <ObservatoryApp />
    </DesktopOnlyGate>
  );
}
