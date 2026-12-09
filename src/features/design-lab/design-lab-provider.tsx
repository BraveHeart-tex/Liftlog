import {
  createSampleLifts,
  dropPending,
  type Lift
} from '@/src/features/design-lab/attempt-board.data';
import {
  attemptBoardFontAssets,
  boardTheme,
  scoresheetTheme,
  type AttemptBoardTheme
} from '@/src/features/design-lab/attempt-board.theme';
import { useFonts } from 'expo-font';
import { NotificationFeedbackType, notificationAsync } from 'expo-haptics';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction
} from 'react';
import { useColorScheme } from 'react-native';

const SAMPLE_ELAPSED_SECONDS = 38 * 60;

export interface RestState {
  deadline: number | null;
  durationSeconds: number;
  liftName: string;
  // Counts finished countdowns so every mounted rest pill can flash once.
  completions: number;
}

interface DesignLabValue {
  fontsLoaded: boolean;
  theme: AttemptBoardTheme;
  setThemeName: (name: AttemptBoardTheme['name']) => void;
  lifts: Lift[];
  setLifts: Dispatch<SetStateAction<Lift[]>>;
  startedAt: number;
  finished: boolean;
  finish: () => void;
  reset: () => void;
  rest: RestState;
  startRest: (durationSeconds: number, liftName: string) => void;
  cancelRest: () => void;
}

const DesignLabContext = createContext<DesignLabValue | null>(null);

// Holds the sample workout for the list and detail screens of the prototype.
// The rest countdown lives here so it keeps running across both screens and
// its completion fires once.
export function DesignLabProvider({ children }: { children: ReactNode }) {
  const [fontsLoaded] = useFonts(attemptBoardFontAssets);
  const systemScheme = useColorScheme();
  const [themeName, setThemeName] = useState<AttemptBoardTheme['name']>(
    systemScheme === 'light' ? 'scoresheet' : 'board'
  );
  const [lifts, setLifts] = useState<Lift[]>(createSampleLifts);
  const [startedAt, setStartedAt] = useState(
    () => Date.now() - SAMPLE_ELAPSED_SECONDS * 1000
  );
  const [finished, setFinished] = useState(false);
  const [rest, setRest] = useState<RestState>({
    deadline: null,
    durationSeconds: 0,
    liftName: '',
    completions: 0
  });

  useEffect(() => {
    if (rest.deadline === null) {
      return;
    }

    const timeout = setTimeout(
      () => {
        setRest(current => ({
          ...current,
          deadline: null,
          completions: current.completions + 1
        }));
        void notificationAsync(NotificationFeedbackType.Success);
      },
      Math.max(0, rest.deadline - Date.now())
    );

    return () => clearTimeout(timeout);
  }, [rest.deadline]);

  const value: DesignLabValue = {
    fontsLoaded,
    theme: themeName === 'board' ? boardTheme : scoresheetTheme,
    setThemeName,
    lifts,
    setLifts,
    startedAt,
    finished,
    finish: () => {
      setLifts(current => dropPending(current));
      setRest(current => ({ ...current, deadline: null }));
      setFinished(true);
    },
    reset: () => {
      setLifts(createSampleLifts());
      setStartedAt(Date.now() - SAMPLE_ELAPSED_SECONDS * 1000);
      setFinished(false);
    },
    rest,
    startRest: (durationSeconds, liftName) =>
      setRest(current => ({
        ...current,
        deadline: Date.now() + durationSeconds * 1000,
        durationSeconds,
        liftName
      })),
    cancelRest: () => setRest(current => ({ ...current, deadline: null }))
  };

  return (
    <DesignLabContext.Provider value={value}>
      {children}
    </DesignLabContext.Provider>
  );
}

export function useDesignLab() {
  const value = useContext(DesignLabContext);

  if (!value) {
    throw new Error('useDesignLab must be used inside DesignLabProvider');
  }

  return value;
}
