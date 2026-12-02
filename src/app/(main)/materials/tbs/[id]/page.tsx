import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { TBSViewer } from "@/components/materials/TBSViewer";
import { TBSTimerBar } from "@/components/materials/TBSTimerBar";
import { allTBSQuestions, findTBSQuestionById, TBS_SUBJECTS } from "@/data/tbs";

interface Props {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return allTBSQuestions.map((q) => ({ id: q.id }));
}

export default async function TBSDetailPage({ params }: Props) {
  const { id } = await params;
  const question = findTBSQuestionById(id);

  if (!question) {
    notFound();
  }

  return (
    <div className="flex flex-col h-screen">
      <Header />
      {/* 問題の科目でタイマーを記録する（他科目のTBSがFARで記録されないように） */}
      <TBSTimerBar subject={TBS_SUBJECTS.find((s) => s === question.subject) ?? "FAR"} />
      <div className="flex-1 min-h-0">
        <TBSViewer question={question} />
      </div>
    </div>
  );
}
