import { useState } from "react";
import { ApiError, quizzesApi } from "../../lib/api";
import { useToastStore } from "../../stores/toastStore";
import type { QuizSessionCompleteResponse, QuizSessionStartResponse } from "../../types/api";
import { QuizResultPage } from "./QuizResultPage";
import { QuizSessionPage, type QuizSessionAnswerRecord } from "./QuizSessionPage";
import { QuizSetupPage } from "./QuizSetupPage";

export function QuizStudioPage() {
  const pushToast = useToastStore((s) => s.pushToast);
  const [activeSession, setActiveSession] = useState<QuizSessionStartResponse | null>(null);
  const [completionResult, setCompletionResult] = useState<QuizSessionCompleteResponse | null>(null);
  const [answerRecords, setAnswerRecords] = useState<QuizSessionAnswerRecord[]>([]);

  const handleSessionStarted = (session: QuizSessionStartResponse) => {
    setActiveSession(session);
    setCompletionResult(null);
    setAnswerRecords([]);
  };

  const handleCompleted = (
    result: QuizSessionCompleteResponse,
    records: QuizSessionAnswerRecord[],
  ) => {
    setCompletionResult(result);
    setAnswerRecords(records);
  };

  const handleRetryWrong = async () => {
    try {
      const retrySession = await quizzesApi.startSession({
        mode: "retry_wrong",
        count: 15,
      });
      handleSessionStarted(retrySession);
    } catch (error) {
      pushToast({
        title: "Tekrar oturumu başlatılamadı",
        description:
          error instanceof ApiError
            ? error.message
            : "Yanlış sorular getirilirken bir hata oluştu.",
        tone: "error",
      });
    }
  };

  const handleRestartSetup = () => {
    setActiveSession(null);
    setCompletionResult(null);
    setAnswerRecords([]);
  };

  if (completionResult) {
    return (
      <QuizResultPage
        result={completionResult}
        records={answerRecords}
        onRetryWrong={() => void handleRetryWrong()}
        onRestartSetup={handleRestartSetup}
      />
    );
  }

  if (activeSession) {
    return (
      <QuizSessionPage
        session={activeSession}
        onCompleted={handleCompleted}
        onExit={handleRestartSetup}
      />
    );
  }

  return <QuizSetupPage onSessionStarted={handleSessionStarted} />;
}

export default QuizStudioPage;
