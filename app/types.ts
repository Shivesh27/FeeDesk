export type Student = {
  id: string;
  name: string;
  student_number: string;
  phone: string | null;
  year: string;
  group: string;
  total: number;
  paid: number;
  due: number;
  items: { id: string; name: string; due: number }[];
};

export type Plan = {
  id: string;
  year: string;
  group: string;
  total: number;
  items: string[];
};