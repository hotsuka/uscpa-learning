"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CheckCircle2, RotateCcw, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { TBSExhibitPanel } from "./TBSExhibitPanel";
import { TBSTaskPanel } from "./TBSTaskPanel";
import { useTBSBankStore } from "@/stores/tbsBankStore";
import { scoreTask, scoreTBSAttempt } from "@/lib/tbs/scoring";
import type {
  TBSQuestion,
  TBSTaskAttempt,
  TBSAttempt,
  TBSAnswerValue,
} from "@/types/tbs";

interface TBSViewerProps {
  question: TBSQuestion;
}

export function TBSViewer({ question }: TBSViewerProps) {
  const router = useRouter();
  const [taskAttempts, setTaskAttempts] = useState<TBSTaskAttempt[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [savedAttempt, setSavedAttempt] = useState<TBSAttempt | null>(null);
  const addAttempt = useTBSBankStore((s) => s.addAttempt);

  const handleTaskSubmit = useCallback(
    (taskId: string, answer: TBSAnswerValue, isCorrect: boolean) => {
      const newAttempt: TBSTaskAttempt = {
        tbsId: question.id,
        taskId,
        userAnswer: answer,
        isCorrect,
        attemptedAt: new Date().toISOString(),
      };

      setTaskAttempts((prev) => {
        const filtered = prev.filter((a) => a.taskId !== taskId);
        return [...filtered, newAttempt];
      });
    },
    [question.id],
  );

  const handleComplete = useCallback(() => {
    // 表のタスクは欄ごとの部分点（本番の採点に合わせる）
    const totalScore = scoreTBSAttempt(question, taskAttempts);
    const attempt: TBSAttempt = {
      tbsId: question.id,
      taskAttempts,
      completedAt: new Date().toISOString(),
      totalScore,
    };
    addAttempt(attempt);
    setSavedAttempt(attempt);
    setIsCompleted(true);
  }, [taskAttempts, question, addAttempt]);

  const handleReset = () => {
    setTaskAttempts([]);
    setIsCompleted(false);
    setSavedAttempt(null);
  };

  const allAnswered = taskAttempts.length === question.tasks.length;
  // 完了・採点前の回答は未保存(ローカルstateのみ)なので離脱時に警告する
  const hasUnsavedProgress = taskAttempts.length > 0 && !isCompleted;

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedProgress) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedProgress]);

  const handleBack = () => {
    if (hasUnsavedProgress) {
      const proceed = confirm(
        "回答が保存されていません。完了・採点する前に戻ると記録が残りません。このまま戻りますか?",
      );
      if (!proceed) return;
    }
    router.push("/materials/tbs");
  };

  if (isCompleted && savedAttempt) {
    // 欄ごとの部分点で数える（表のタスクは欄の数、それ以外は1欄）
    const scores = question.tasks.map((task) => {
      const ta = savedAttempt.taskAttempts.find((a) => a.taskId === task.id);
      return scoreTask(task, ta?.userAnswer ?? null);
    });
    const earnedFields = scores.reduce((n, s) => n + s.earned, 0);
    const possibleFields = scores.reduce((n, s) => n + s.possible, 0);
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center gap-6">
        <CheckCircle2 className="h-16 w-16 text-green-500" />
        <div>
          <h2 className="text-2xl font-bold text-gray-900">TBS 完了！</h2>
          <p className="text-gray-500 mt-1">{question.title}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-6 w-full max-w-sm">
          <p className="text-4xl font-bold text-blue-600">
            {savedAttempt.totalScore}%
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {earnedFields} / {possibleFields} 欄正解
          </p>
          <div className="mt-4 space-y-2">
            {savedAttempt.taskAttempts
              .slice()
              .sort((a, b) => a.taskId.localeCompare(b.taskId))
              .map((ta) => {
                const task = question.tasks.find((t) => t.id === ta.taskId);
                const s = task ? scoreTask(task, ta.userAnswer) : null;
                // 表のタスクは「4/10欄」のように部分点を出す
                const label =
                  task?.answerType === "table" && s
                    ? `${s.earned}/${s.possible}欄`
                    : ta.isCorrect
                      ? "正解"
                      : "不正解";
                return (
                  <div
                    key={ta.taskId}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-gray-600">
                      {task?.workTab ?? ta.taskId}
                    </span>
                    <span
                      className={
                        ta.isCorrect ? "text-green-600" : "text-red-500"
                      }
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handleReset}>
            <RotateCcw className="h-4 w-4 mr-1" />
            再挑戦
          </Button>
          <Link href="/materials/tbs">
            <Button>
              <ArrowLeft className="h-4 w-4 mr-1" />
              問題一覧へ
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-4 py-2 border-b bg-white shrink-0">
        <button
          onClick={handleBack}
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-sm font-semibold text-gray-800 flex-1 truncate">
          {question.title}
        </h1>
        {allAnswered && (
          <Button size="sm" onClick={handleComplete}>
            完了・採点
          </Button>
        )}
      </div>

      <div className="flex flex-1 min-h-0">
        <div className="w-1/2 min-w-0 flex flex-col">
          <TBSExhibitPanel
            scenario={question.scenario}
            exhibits={question.exhibits}
          />
        </div>
        <div className="w-1/2 min-w-0 flex flex-col">
          <TBSTaskPanel
            tasks={question.tasks}
            taskAttempts={taskAttempts}
            onTaskSubmit={handleTaskSubmit}
            allAnswered={allAnswered}
            onComplete={handleComplete}
          />
        </div>
      </div>
    </div>
  );
}
