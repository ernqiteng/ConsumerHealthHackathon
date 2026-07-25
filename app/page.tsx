import AttentionCard from "@/components/AttentionCard";
import ConfirmationTrail from "@/components/ConfirmationTrail";
import PatientHeader from "@/components/PatientHeader";
import PacingStrip from "@/components/PacingStrip";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f7f5f0] px-5 py-8 text-[#17211f] sm:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <PatientHeader />
        <PacingStrip />
        <AttentionCard />
        <ConfirmationTrail />
      </div>
    </main>
  );
}