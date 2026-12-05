import JournalView from "@/components/JournalView";

export default async function SavedReadingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JournalView readingId={id} />;
}
