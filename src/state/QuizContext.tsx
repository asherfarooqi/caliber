import { createContext, useContext, useEffect, useReducer, type ReactNode, type Dispatch } from 'react';
import { quizReducer, initialState, loadPersisted, persist, type Action, type QuizState } from './quizReducer';

interface QuizContextValue {
  state: QuizState;
  dispatch: Dispatch<Action>;
}

const QuizContext = createContext<QuizContextValue | null>(null);

/** Restores the draft (refresh / Back / "Edit lifts") and keeps it saved. */
export function QuizProvider({ children, initialStep }: { children: ReactNode; initialStep?: number }) {
  const [state, dispatch] = useReducer(quizReducer, undefined, () => {
    const saved = loadPersisted() ?? initialState;
    return initialStep === undefined ? saved : { ...saved, step: initialStep };
  });
  useEffect(() => persist(state), [state]);
  return <QuizContext.Provider value={{ state, dispatch }}>{children}</QuizContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useQuiz(): QuizContextValue {
  const ctx = useContext(QuizContext);
  if (!ctx) throw new Error('useQuiz must be used within QuizProvider');
  return ctx;
}
