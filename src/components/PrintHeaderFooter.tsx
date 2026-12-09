import React from 'react';
import { SchoolMetadata } from '../types';

interface DocHeaderProps {
  title: string;
  metadata: SchoolMetadata;
  variant?: 'standard' | 'hadir';
}

export const DocHeader: React.FC<DocHeaderProps> = ({
  title,
  metadata,
  variant = 'standard',
}) => {
  if (variant === 'hadir') {
    const semNum = metadata.semester.split(' ')[0] || '1';
    return (
      <div className="text-center mb-3 print:mb-2">
        <h2 className="text-sm font-bold uppercase tracking-wide">
          DAFTAR HADIR PEMBELAJARAN SEMESTER {semNum}
        </h2>
        <div className="text-xs font-bold uppercase">{metadata.schoolName}</div>
        <div className="text-xs font-bold uppercase">
          TAHUN AJARAN {metadata.academicYear}
        </div>
        <div className="text-xs font-bold uppercase">
          KELAS : {metadata.className} / MAPEL : {metadata.subjectName}
        </div>
      </div>
    );
  }

  return (
    <div className="mb-3 print:mb-2">
      <h2 className="text-center text-sm font-bold uppercase tracking-wide mb-3 print:mb-2">
        {title}
      </h2>
      <div className="flex justify-between text-xs gap-4">
        <table className="border-collapse">
          <tbody>
            <tr>
              <td className="pr-6 py-0.5 font-medium">Nama Sekolah</td>
              <td className="py-0.5">: {metadata.schoolName.toUpperCase()}</td>
            </tr>
            <tr>
              <td className="pr-6 py-0.5 font-medium">Kelas</td>
              <td className="py-0.5">: {metadata.className}</td>
            </tr>
          </tbody>
        </table>
        <table className="border-collapse">
          <tbody>
            <tr>
              <td className="pr-6 py-0.5 font-medium">Semester</td>
              <td className="py-0.5">: {metadata.semester}</td>
            </tr>
            <tr>
              <td className="pr-6 py-0.5 font-medium">Tahun Ajaran</td>
              <td className="py-0.5">: {metadata.academicYear}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const DocSignatureFooter: React.FC<{ metadata: SchoolMetadata }> = ({
  metadata,
}) => {
  return (
    <div className="mt-5 print:mt-4 flex justify-between text-xs px-4 print:px-2">
      <div className="w-64">
        <div>MENGETAHUI</div>
        <div>Kepala {metadata.schoolName}</div>
        <div className="h-14 print:h-12" />
        <div className="font-bold underline">{metadata.principalName}</div>
        <div>NIP {metadata.principalNip}</div>
      </div>
      <div className="w-64">
        <div>
          {metadata.city}, {metadata.signDate || '........................'}
        </div>
        <div>Guru Mata Pelajaran</div>
        <div className="h-14 print:h-12" />
        <div className="font-bold underline">{metadata.teacherName}</div>
        <div>NIP {metadata.teacherNip}</div>
      </div>
    </div>
  );
};

