export const official =
  "low = 0, high = 8. Iteration 1: mid = 4, array[4] = 23, 31 is greater, so low = 5. Iteration 2: mid = 6, array[6] = 38, 31 is smaller, so high = 5. Iteration 3: mid = 5, array[5] = 31, found at index 5. Three middle elements inspected.";
export const table =
  "low | high | mid | value\n0 | 8 | 4 | 23\n5 | 8 | 6 | 38\n5 | 5 | 5 | 31\nFound at index five in three comparisons.";
export const partial =
  "The first mid is 4 and the value is 23. Since 31 is bigger I go right. It ends at index 5.";
export const linear =
  "Binary Search checks 3, 8, 12, 17, 23 and 31 one by one, so 6 elements are inspected.";
