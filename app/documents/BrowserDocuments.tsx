'use client';

import { useEffect } from 'react';
import { getStudentResource } from '@/lib/courseData';
import { studentGuidesFile } from '@/lib/studentResourceFields';
import BrowserCourseData from '../_components/BrowserCourseData';
import DocumentsContent, { type Filters } from './DocumentsContent';

function loadGuides() {
  return getStudentResource(studentGuidesFile);
}

function GuideTarget() {
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    target?.focus();
  }, []);
  return null;
}

export default function BrowserDocuments(filters: Filters) {
  return (
    <BrowserCourseData load={loadGuides} loading='Loading student guides…'>
      {(library) => (
        <>
          <DocumentsContent {...filters} library={library} />
          <GuideTarget />
        </>
      )}
    </BrowserCourseData>
  );
}
