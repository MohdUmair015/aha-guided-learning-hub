export const solution = {
  iterations: [
    { low: 0, high: 8, mid: 4, value: 23, decision: "23 is smaller than 31. Move low to 5." },
    { low: 5, high: 8, mid: 6, value: 38, decision: "38 is greater than 31. Move high to 5." },
    {
      low: 5,
      high: 5,
      mid: 5,
      value: 31,
      decision: "The middle element matches the target. Stop.",
    },
  ],
  finalIndex: 5,
  inspectedCount: 3,
};

export const gaps = [
  "foundations",
  "linear",
  "bounds",
  "midpoint",
  "indexValue",
  "half",
  "update",
  "offByOne",
  "iterations",
  "count",
  "answerOnly",
] as const;
export type Gap = (typeof gaps)[number];

// First scaffold, more specific scaffold, one practice recommendation.
export const guidance: Record<Gap, [string, string, string]> = {
  foundations: [
    "Binary search works on a sorted array by checking the middle element first so each step cuts the search space in half. To begin, which two indices mark the very first and last positions of the array?",
    "Start by marking the first index and the last index as your initial boundaries, then average them and round down to find the middle index. What element sits at that first middle position?",
    "Begin by writing the first and last indices of the array, then find the middle element before deciding which half to keep.",
  ],
  linear: [
    "Which position could you inspect to compare the two halves?",
    "Mark the two ends and take the floor of their average. How does the value there compare with the target?",
    "Trace the search again, recording only the middle element at each comparison.",
  ],
  bounds: [
    "Which positions bound the whole array before you start?",
    "Write the zero-based index under each end of the array. Which pair encloses all the values?",
    "Label the first and last indices before tracing a fresh search.",
  ],
  midpoint: [
    "How would you locate the middle of your current range?",
    "Average the two current boundary indices and round down. Which element does that index point to?",
    "Calculate the middle from the current boundaries on each row of your trace.",
  ],
  indexValue: [
    "Which part of your comparison is a position, and which part is an element?",
    "Make two columns for the middle index and the value stored there. Which column should you compare with the target?",
    "Pair each middle index with the value stored at that position.",
  ],
  half: [
    "What does the order of the array tell you about which half can still contain the target?",
    "Compare the middle value with the target. If it is smaller, which side contains larger values?",
    "Explain which half you discard after each comparison.",
  ],
  update: [
    "Which boundary changes after that comparison?",
    "Exclude the middle you just checked by moving the appropriate boundary one position past it. What range remains?",
    "Record the new boundary immediately after each comparison.",
  ],
  offByOne: [
    "Does the next range still include the middle you already checked?",
    "Move one position beyond the discarded middle and keep the other boundary fixed. Which indices remain eligible?",
    "Check that every unsuccessful comparison removes its middle index from the next range.",
  ],
  iterations: [
    "What happens in the remaining range after your first comparison?",
    "Write the new pair of boundaries on a fresh row and calculate its middle. How would you continue until the target matches?",
    "Add a row for every remaining range until its middle value matches the target.",
  ],
  count: [
    "How could your trace tell you how many middle elements you inspected?",
    "Mark each row where you compared a middle value, including the successful comparison. How many marks are there?",
    "Count one inspection for each comparison in your completed trace.",
  ],
  answerOnly: [
    "How did the search narrow the range to the position you chose?",
    "Start with the two end indices and compare their middle value with the target. What boundary changes next?",
    "Build a trace that connects your final position to the comparisons that led there.",
  ],
};
export const neutral = "Could you explain what you meant in your attempt?";
export const redirect =
  "Let’s return to the Binary Search practice problem. Please share your attempt.";
export const extension =
  "Trace a search for an absent target and mark where the range becomes empty.";
