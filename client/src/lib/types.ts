export interface Student {
  id: string;
  firstName: string;
  lastName: string;
}

export interface Lesson {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  students: Student[];
}

export interface DialogProps {
  onclose: () => void;
  onsaved: (message: string) => Promise<void>;
}

export type Dialog =
  | { type: 'student'; student?: Student }
  | { type: 'delete'; student: Student; lessonCount: number }
  | { type: 'lesson' }
  | { type: 'assign'; lesson: Lesson };
