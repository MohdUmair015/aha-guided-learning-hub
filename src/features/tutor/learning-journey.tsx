const stages = ["Explore", "Reason", "Reflect"] as const;

export function LearningJourney({ current }: { current: (typeof stages)[number] }) {
  const currentIndex = stages.indexOf(current);
  return (
    <ol className="learning-journey" aria-label="Learning journey">
      {stages.map((stage, index) => (
        <li
          key={stage}
          aria-current={index === currentIndex ? "step" : undefined}
          data-state={index < currentIndex ? "past" : index === currentIndex ? "current" : "next"}
        >
          <span aria-hidden="true" />
          {stage}
        </li>
      ))}
    </ol>
  );
}
