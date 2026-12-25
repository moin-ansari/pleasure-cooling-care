"use client";
import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { MAX_PROBLEM_DETAIL, problemText } from "@/constants/problems";

// "What is wrong?" for a repair. Give it a new key when the service changes, so it starts empty.
export default function ProblemField({
  id,
  label = "What is the problem?",
  options,
  onChange,
  selectClass,
  inputClass,
  labelClass = "text-sm font-medium",
}: {
  id: string;
  label?: string;
  options: string[];
  onChange: (text: string) => void;
  selectClass: string;
  inputClass?: string;
  labelClass?: string;
}) {
  const [choice, setChoice] = useState("");
  const [detail, setDetail] = useState("");
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className={labelClass}>
        {label} <span className="text-sm font-normal opacity-80">(optional)</span>
      </label>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
        <select
          id={id}
          className={selectClass}
          value={choice}
          onChange={(e) => {
            setChoice(e.target.value);
            onChange(problemText(e.target.value, detail));
          }}
        >
          <option value="">Choose the problem</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <Input
          id={`${id}-detail`}
          aria-label="More about the problem"
          placeholder="Brand, error code or anything else"
          maxLength={MAX_PROBLEM_DETAIL}
          className={inputClass}
          value={detail}
          onChange={(e) => {
            setDetail(e.target.value);
            onChange(problemText(choice, e.target.value));
          }}
        />
      </div>
    </div>
  );
}
