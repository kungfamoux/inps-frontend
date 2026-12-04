import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/contexts/session-context';
import { apiClient } from '@/lib/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import MatrixView from '@/components/results/MatrixView';
import SubjectView from '@/components/results/SubjectView';
import StudentView from '@/components/results/StudentView';

interface SubjectAssignment {
  id: string;
  subjectId: string;
  classId: string;
  subject: {
    id: string;
    subjectName: string;
    subjectCode: string;
  };
}

interface PendingTasksResponse {
  success: boolean;
  data: {
    class?: string | null;
    section?: string | null;
    role: string;
    tasks: Array<{ type: string; message: string; priority: string }>;
    total: number;
  };
}

interface SubjectsResponse {
  success: boolean;
  data: SubjectAssignment[];
}

interface Student {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
}

interface StudentResultsResponse {
  success: boolean;
  data: any;
}

type EntryMode = 'matrix' | 'subject' | 'student';

export default function TeacherResults() {
  const queryClient = useQueryClient();
  const { currentTerm } = useSession();
  const [entryMode, setEntryMode] = useState<EntryMode>('matrix');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedStudent, setSelectedStudent] = useState<string>('');
  
  // Matrix view state
  const [currentSubjectStart, setCurrentSubjectStart] = useState(0);
  const subjectsPerPage = 4;
  const [studentScores, setStudentScores] = useState<{[key: string]: {[key: string]: {ca1Score: number | null; ca2Score: number | null; examScore: number | null}}}>({});
  const [modifiedStudentIds, setModifiedStudentIds] = useState<Set<string>>(new Set());
  
  // Get teacher's class from pending tasks
  const { data: pendingTasks, isLoading: classLoading } = useQuery<PendingTasksResponse>({
    queryKey: ['teacher-pending-tasks'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<PendingTasksResponse>('/api/teacher/students/pending-tasks');
        return response;
      } catch (error) {
        return {
          success: true,
          data: {
            class: null,
            section: null,
            role: 'TEACHER',
            tasks: [],
            total: 0,
          },
        };
      }
    },
  });

  // Get class ID by class name
  const { data: classData } = useQuery<{id: string; name: string} | null>({
    queryKey: ['teacher-class-id', pendingTasks?.data?.class],
    queryFn: async () => {
      if (!pendingTasks?.data?.class) {
        return null;
      }
      try {
        const response = await apiClient.get<{ data: {id: string; name: string}[] }>('/api/admin/classes');
        const classInfo = response.data.find((c: {id: string; name: string}) => c.name === pendingTasks.data.class);
        return classInfo || null;
      } catch (error) {
        return null;
      }
    },
    enabled: !!pendingTasks?.data?.class,
  });

  // Get subjects assigned to the teacher
  const { data: subjectsData, isLoading: subjectsLoading } = useQuery<SubjectsResponse>({
    queryKey: ['teacher-subjects', classData?.id, currentTerm],
    queryFn: async () => {
      if (!classData?.id || !currentTerm) {
        return { success: true, data: [] };
      }
      try {
        const response = await apiClient.get<SubjectsResponse>('/api/teacher/results/subjects', {
          academicYear: currentTerm.session,
          term: currentTerm.term,
        });
        // Filter by teacher's class
        const filtered = response.data.filter(s => s.classId === classData.id);
        return { success: true, data: filtered };
      } catch (error) {
        return { success: true, data: [] };
      }
    },
    enabled: !!classData?.id && !!currentTerm,
  });

  // Get students in teacher's class
  const { data: studentsData, isLoading: studentsLoading } = useQuery({
    queryKey: ['teacher-students', classData?.id],
    queryFn: async () => {
      if (!classData?.id) {
        return { success: true, data: [] as Student[] };
      }
      try {
        const response = await apiClient.get('/api/teacher/students');
        return response;
      } catch (error) {
        return { success: true, data: [] as Student[] };
      }
    },
    enabled: !!classData?.id,
  });

  // Get students with results for selected subject (Subject View)
  const { data: studentsWithResults, isLoading: subjectResultsLoading, refetch: refetchSubjectResults } = useQuery({
    queryKey: ['teacher-subject-results', classData?.id, selectedSubject, currentTerm],
    queryFn: async () => {
      if (!classData?.id || !selectedSubject || !currentTerm) {
        return { success: true, data: [] as any[] };
      }
      try {
        const response = await apiClient.get(`/api/teacher/results/class/${classData.id}/subject/${selectedSubject}/students`, {
          termId: currentTerm.id,
          sessionId: currentTerm.sessionId,
        });
        return response;
      } catch (error) {
        return { success: true, data: [] as any[] };
      }
    },
    enabled: !!classData?.id && !!selectedSubject && !!currentTerm && entryMode === 'subject',
  });

  // Get subjects with results for selected student (Student View)
  const { data: studentSubjectsData, isLoading: studentSubjectsLoading, refetch: refetchStudentSubjects } = useQuery<StudentResultsResponse>({
    queryKey: ['teacher-student-subjects', classData?.id, selectedStudent, currentTerm],
    queryFn: async () => {
      if (!classData?.id || !selectedStudent || !currentTerm) {
        return { success: true, data: [] };
      }
      try {
        const response = await apiClient.get<StudentResultsResponse>(`/api/teacher/results/class/${classData.id}/student/${selectedStudent}/subjects`, {
          academicYear: currentTerm.session,
          term: currentTerm.term,
          termId: currentTerm.id,
          sessionId: currentTerm.sessionId,
        });
        return response;
      } catch (error) {
        return { success: true, data: null };
      }
    },
    enabled: !!classData?.id && !!selectedStudent && !!currentTerm && entryMode === 'student',
  });

  // Bulk upload mutation (Subject View)
  const bulkUploadMutation = useMutation({
    mutationFn: async (records: Array<{ studentId: string; ca1Score: number; ca2Score: number; examScore: number }>) => {
      const payload = {
        classId: classData!.id,
        subjectId: selectedSubject,
        termId: currentTerm!.id,
        sessionId: currentTerm!.sessionId,
        records,
      };
      await apiClient.post('/api/teacher/results/bulk', payload);
    },
    onSuccess: () => {
      toast.success('Results saved successfully');
      refetchSubjectResults();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to save results');
    },
  });

  // Student bulk upload mutation (Student View)
  const studentBulkUploadMutation = useMutation({
    mutationFn: async (records: Array<{ subjectId: string; ca1Score: number; ca2Score: number; examScore: number }>) => {
      const payload = {
        classId: classData!.id,
        termId: currentTerm!.id,
        sessionId: currentTerm!.sessionId,
        results: records,
      };
      await apiClient.post(`/api/teacher/results/student/${selectedStudent}/bulk`, payload);
    },
    onSuccess: () => {
      toast.success('Results saved successfully');
      refetchStudentSubjects();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to save results');
    },
  });

  // Recalculate mutation
  const recalculateMutation = useMutation({
    mutationFn: async (subjectId: string) => {
      const payload = {
        classId: classData!.id,
        subjectId,
        termId: currentTerm!.id,
        sessionId: currentTerm!.sessionId,
      };
      await apiClient.post('/api/teacher/results/recalculate', payload);
    },
    onSuccess: () => {
      toast.success('Rankings recalculated successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to recalculate rankings');
    },
  });

  const className = pendingTasks?.data?.class || pendingTasks?.data?.section || 'Not assigned';
  const subjects = subjectsData?.data || [];
  const students = studentsData?.data || [];
  const displayedSubjects = subjects.slice(currentSubjectStart, currentSubjectStart + subjectsPerPage);

  // Load existing scores for Matrix View
  const { data: matrixData, isLoading: matrixLoading } = useQuery({
    queryKey: ['teacher-matrix-data', classData?.id, students, currentTerm, entryMode],
    queryFn: async () => {
      if (!classData?.id || !students || students.length === 0 || !currentTerm || entryMode !== 'matrix') {
        return null;
      }
      try {
        // Fetch results for each student in parallel
        const promises = students.map((student: Student) =>
          apiClient.get(`/api/teacher/results/class/${classData.id}/student/${student.id}/subjects`, {
            academicYear: currentTerm.session,
            term: currentTerm.term,
            termId: currentTerm.id,
            sessionId: currentTerm.sessionId,
          })
        );
        const responses = await Promise.all(promises);
        
        // Transform into MatrixView format
        const matrixData = responses.map((response, index) => {
          const student = students[index];
          const subjectData: {[key: string]: any} = {};
          
          if ((response as any).success && (response as any).data?.subjects) {
            (response as any).data.subjects.forEach((item: any) => {
              subjectData[item.subject.id] = {
                ca1Score: item.result?.scores?.ca1 || null,
                ca2Score: item.result?.scores?.ca2 || null,
                examScore: item.result?.scores?.exam || null,
                total: item.result?.scores?.total || 0,
                grade: item.result?.scores?.grade || 'F',
                isComplete: !!item.result,
              };
            });
          }
          
          return {
            studentId: student.id,
            studentName: `${student.firstName} ${student.lastName}`,
            admissionNumber: student.admissionNumber,
            subjects: subjectData,
          };
        });
        
        return matrixData;
      } catch (error) {
        return null;
      }
    },
    enabled: !!classData?.id && !!students && students.length > 0 && !!currentTerm && entryMode === 'matrix',
  });

  const handleScoreChange = (studentId: string, subjectId: string, field: 'ca1Score' | 'ca2Score' | 'examScore', value: number | null) => {
    setStudentScores(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [subjectId]: {
          ...prev[studentId]?.[subjectId],
          [field]: value,
        },
      },
    }));
    setModifiedStudentIds(prev => new Set([...prev, studentId]));
  };

  const handleSubjectScoreChange = (studentId: string, field: 'ca1Score' | 'ca2Score' | 'examScore', value: number | null) => {
    // Store subject view scores separately
    // For now, this is handled by the DOM elements in handleSubjectSave
  };

  const handleStudentScoreChange = (subjectId: string, field: 'ca1Score' | 'ca2Score' | 'examScore', value: number | null) => {
    // Store student view scores separately
    // For now, this is handled by the DOM elements in handleStudentSave
  };

  const handleSubjectNavigation = (direction: 'previous' | 'next') => {
    if (direction === 'previous') {
      setCurrentSubjectStart(Math.max(0, currentSubjectStart - subjectsPerPage));
    } else {
      setCurrentSubjectStart(Math.min(currentSubjectStart + subjectsPerPage, subjects.length - subjectsPerPage));
    }
  };

  const handleMatrixSave = async () => {
    if (modifiedStudentIds.size === 0) {
      toast.info('No changes to save');
      return;
    }

    const studentsToSave = matrixData?.filter(s => modifiedStudentIds.has(s.studentId)) || [];
    
    for (const student of studentsToSave) {
      const records: Array<{subjectId: string; ca1Score: number; ca2Score: number; examScore: number}> = [];
      
      Object.entries(student.subjects).forEach(([subjectId, scores]) => {
        const localScores = studentScores[student.studentId]?.[subjectId];
        const ca1Score = localScores?.ca1Score ?? scores.ca1Score ?? 0;
        const ca2Score = localScores?.ca2Score ?? scores.ca2Score ?? 0;
        const examScore = localScores?.examScore ?? scores.examScore ?? 0;
        
        records.push({
          subjectId,
          ca1Score,
          ca2Score,
          examScore,
        });
      });

      const payload = {
        classId: classData!.id,
        termId: currentTerm!.id,
        sessionId: currentTerm!.sessionId,
        results: records,
      };
      
      await apiClient.post(`/api/teacher/results/student/${student.studentId}/bulk`, payload);
    }

    toast.success('Results saved successfully');
    setModifiedStudentIds(new Set());
    
    // Recalculate for each subject
    for (const subject of subjects) {
      await recalculateMutation.mutateAsync(subject.subjectId);
    }
  };

  const handleSubjectSave = () => {
    const students = (studentsWithResults as any)?.data || [];
    const records = students.map((student: any) => {
      const ca1Input = document.getElementById(`ca1-${student.student.id}`) as HTMLInputElement;
      const ca2Input = document.getElementById(`ca2-${student.student.id}`) as HTMLInputElement;
      const examInput = document.getElementById(`exam-${student.student.id}`) as HTMLInputElement;
      
      return {
        studentId: student.student.id,
        ca1Score: Number(ca1Input?.value) || 0,
        ca2Score: Number(ca2Input?.value) || 0,
        examScore: Number(examInput?.value) || 0,
      };
    });

    bulkUploadMutation.mutate(records, {
      onSuccess: () => {
        // Recalculate after save
        recalculateMutation.mutate(selectedSubject);
      },
    });
  };

  const handleStudentSave = () => {
    const subjects = (studentSubjectsData as any)?.data?.subjects || [];
    const records = subjects.map((item: any) => {
      const ca1Input = document.getElementById(`ca1-${item.subject.id}`) as HTMLInputElement;
      const ca2Input = document.getElementById(`ca2-${item.subject.id}`) as HTMLInputElement;
      const examInput = document.getElementById(`exam-${item.subject.id}`) as HTMLInputElement;
      
      return {
        subjectId: item.subject.id,
        ca1Score: Number(ca1Input?.value) || 0,
        ca2Score: Number(ca2Input?.value) || 0,
        examScore: Number(examInput?.value) || 0,
      };
    });

    studentBulkUploadMutation.mutate(records, {
      onSuccess: () => {
        // Recalculate for each subject
        subjects.forEach((item: any) => {
          recalculateMutation.mutate(item.subject.id);
        });
      },
    });
  };

  // Empty state
  if (!classLoading && !pendingTasks?.data?.class) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Results Management</h1>
          <p className="text-muted-foreground mt-2">
            Upload and manage student assessment results
          </p>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-8 text-muted-foreground">
              No class assigned. Please contact the administrator.
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (classLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Results Management</h1>
          <p className="text-muted-foreground mt-2">
            {className} • {currentTerm?.term || 'Current Term'}
          </p>
        </div>
        <Button onClick={() => {
          if (entryMode === 'matrix') handleMatrixSave();
          else if (entryMode === 'subject') handleSubjectSave();
          else if (entryMode === 'student') handleStudentSave();
        }} disabled={bulkUploadMutation.isPending || studentBulkUploadMutation.isPending || recalculateMutation.isPending}>
          <Save className="mr-2 h-4 w-4" />
          Save Results
        </Button>
      </div>

      {/* Tabs */}
      <Tabs value={entryMode} onValueChange={(v) => setEntryMode(v as EntryMode)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="matrix">Matrix View</TabsTrigger>
          <TabsTrigger value="subject">By Subject</TabsTrigger>
          <TabsTrigger value="student">By Student</TabsTrigger>
        </TabsList>

        {/* Matrix View */}
        <TabsContent value="matrix" className="space-y-4">
          {matrixLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : matrixData ? (
            <MatrixView
              subjects={subjects.map(s => ({
                id: s.subjectId,
                subjectName: s.subject.subjectName,
                subjectCode: s.subject.subjectCode,
              }))}
              displayedSubjects={displayedSubjects.map(s => ({
                id: s.subjectId,
                subjectName: s.subject.subjectName,
                subjectCode: s.subject.subjectCode,
              }))}
              students={matrixData}
              onScoreChange={handleScoreChange}
              onSubjectNavigation={handleSubjectNavigation}
              currentSubjectStart={currentSubjectStart}
              subjectsPerPage={subjectsPerPage}
            />
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center py-8 text-muted-foreground">
                  No data available
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Subject View */}
        <TabsContent value="subject" className="space-y-4">
          <SubjectView
            subjects={subjects.map(s => ({
              id: s.subjectId,
              subjectName: s.subject.subjectName,
              subjectCode: s.subject.subjectCode,
            }))}
            selectedSubject={selectedSubject}
            onSubjectChange={setSelectedSubject}
            students={(studentsWithResults as any)?.data?.map((item: any) => ({
              studentId: item.student.id,
              studentName: `${item.student.firstName} ${item.student.lastName}`,
              admissionNumber: item.student.admissionNumber,
              ca1Score: item.result?.scores?.ca1 || null,
              ca2Score: item.result?.scores?.ca2 || null,
              examScore: item.result?.scores?.exam || null,
              total: item.result?.scores?.total || 0,
              grade: item.result?.scores?.grade || 'F',
              isComplete: !!item.result,
            })) || []}
            onScoreChange={handleSubjectScoreChange}
            onRemarkChange={() => {}}
            subjectRemark=""
            onPreviousSubject={() => {
              const idx = subjects.findIndex(s => s.subjectId === selectedSubject);
              if (idx > 0) setSelectedSubject(subjects[idx - 1].subjectId);
            }}
            onNextSubject={() => {
              const idx = subjects.findIndex(s => s.subjectId === selectedSubject);
              if (idx < subjects.length - 1) setSelectedSubject(subjects[idx + 1].subjectId);
            }}
          />
        </TabsContent>

        {/* Student View */}
        <TabsContent value="student" className="space-y-4">
          <StudentView
            students={students.map(s => ({
              id: s.id,
              firstName: s.firstName,
              lastName: s.lastName,
              admissionNumber: s.admissionNumber,
            }))}
            selectedStudent={selectedStudent}
            onStudentChange={setSelectedStudent}
            subjectScores={studentSubjectsData?.data?.subjects?.map((item: any) => ({
              subjectId: item.subject.id,
              subjectName: item.subject.subjectName,
              subjectCode: item.subject.subjectCode,
              ca1Score: item.result?.scores?.ca1 || null,
              ca2Score: item.result?.scores?.ca2 || null,
              examScore: item.result?.scores?.exam || null,
              total: item.result?.scores?.total || 0,
              grade: item.result?.scores?.grade || 'F',
              isComplete: !!item.result,
            })) || []}
            onScoreChange={handleStudentScoreChange}
            overallPosition={0}
            totalStudents={students.length}
            classAverage={0}
            onPreviousStudent={() => {
              const idx = students.findIndex(s => s.id === selectedStudent);
              if (idx > 0) setSelectedStudent(students[idx - 1].id);
            }}
            onNextStudent={() => {
              const idx = students.findIndex(s => s.id === selectedStudent);
              if (idx < students.length - 1) setSelectedStudent(students[idx + 1].id);
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
