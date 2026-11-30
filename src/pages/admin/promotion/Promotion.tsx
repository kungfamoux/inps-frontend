import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/api/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowUpCircle,
  Users,
  GraduationCap,
  AlertTriangle,
  CheckCircle,
  Loader2,
  ArrowRight,
  Calendar,
  XCircle,
  ArrowDownCircle,
} from "lucide-react";

interface AcademicSession {
  id: string;
  session: string;
  status: string;
  terms: Array<{
    id: string;
    term: string;
    status: string;
  }>;
}

interface PromotionPreviewStudent {
  studentId: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  currentLevel: string;
  currentClass: string;
  currentClassId: string;
  nextLevel: string;
  defaultAction: string;
  reason: string;
}

interface PromotionAction {
  studentId: string;
  action: "PROMOTE" | "REPEAT" | "GRADUATE" | "LEFT_SCHOOL" | "NEEDS_DECISION";
  targetLevel?: string;
  reason?: string;
}

export default function Promotion() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [previewData, setPreviewData] = useState<PromotionPreviewStudent[]>([]);
  const [studentActions, setStudentActions] = useState<Map<string, PromotionAction>>(new Map());
  const [executionResult, setExecutionResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState<"select" | "preview" | "result">("select");

  // Fetch all sessions
  const { data: sessionsData, isLoading: sessionsLoading } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => adminApi.getAllSessions(),
  });

  // Fetch classes for filtering
  const { data: classesData } = useQuery({
    queryKey: ["classes"],
    queryFn: () => adminApi.getAllClasses(),
  });

  const sessions = sessionsData?.data || [];
  const classes = classesData?.data || [];

  // Preview mutation
  const previewMutation = useMutation({
    mutationFn: ({ sessionId, classId }: { sessionId: string; classId?: string }) =>
      adminApi.getPromotionPreview(sessionId, classId),
    onSuccess: (data) => {
      setPreviewData(data.data || []);
      // Initialize student actions with defaults
      const actionsMap = new Map<string, PromotionAction>();
      data.data?.forEach((student: PromotionPreviewStudent) => {
        actionsMap.set(student.studentId, {
          studentId: student.studentId,
          action: student.defaultAction as any,
          reason: student.reason,
        });
      });
      setStudentActions(actionsMap);
      setStep("preview");
      setError("");
    },
    onError: (err: any) => {
      setError(err.message || "Failed to load preview");
      setPreviewData([]);
    },
  });

  // Execute promotion mutation
  const executeMutation = useMutation({
    mutationFn: ({ sessionId, actions }: { sessionId: string; actions: PromotionAction[] }) =>
      adminApi.executePromotion(sessionId, actions),
    onSuccess: (data) => {
      setExecutionResult(data.data);
      setStep("result");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
    onError: (err: any) => {
      setError(err.message || "Promotion execution failed");
    },
  });

  const selectedSession = sessions.find((s: AcademicSession) => s.id === selectedSessionId);
  const completedTerms = selectedSession?.terms?.filter((t: any) => t.status === "COMPLETED") || [];
  const isReady = completedTerms.length === 3;

  const handleLoadPreview = () => {
    if (!selectedSessionId) {
      setError("Please select a session");
      return;
    }
    if (!isReady) {
      setError("All 3 terms must be completed before promotion");
      return;
    }
    previewMutation.mutate({ sessionId: selectedSessionId, classId: selectedClassId || undefined });
  };

  const handleActionChange = (studentId: string, action: string) => {
    setStudentActions((prev) => {
      const newMap = new Map(prev);
      const current = newMap.get(studentId);
      newMap.set(studentId, {
        studentId,
        action: action as any,
        reason: current?.reason,
      });
      return newMap;
    });
  };

  const handleMarkAllP5 = (action: "PROMOTE" | "REPEAT" | "LEFT_SCHOOL") => {
    setStudentActions((prev) => {
      const newMap = new Map(prev);
      previewData.forEach((student) => {
        if (student.currentLevel === "PRIMARY_5") {
          const current = newMap.get(student.studentId);
          newMap.set(student.studentId, {
            studentId: student.studentId,
            action,
            reason: current?.reason,
          });
        }
      });
      return newMap;
    });
  };

  const handleExecute = () => {
    if (!selectedSessionId) {
      setError("Please select a session");
      return;
    }

    const actions = Array.from(studentActions.values());
    const needsDecision = actions.filter((a) => a.action === "NEEDS_DECISION").length;

    if (needsDecision > 0) {
      setError(`${needsDecision} students still need decisions. Please resolve them before executing.`);
      return;
    }

    if (!confirm(`Are you sure you want to execute promotion for ${actions.length} students?`)) {
      return;
    }

    executeMutation.mutate({ sessionId: selectedSessionId, actions });
  };

  const handleReset = () => {
    setSelectedSessionId("");
    setSelectedClassId("");
    setPreviewData([]);
    setStudentActions(new Map());
    setExecutionResult(null);
    setError("");
    setStep("select");
  };

  const filteredPreview = selectedClassId
    ? previewData.filter((s) => s.currentClassId === selectedClassId)
    : previewData;

  const actionCounts = {
    PROMOTE: Array.from(studentActions.values()).filter((a) => a.action === "PROMOTE").length,
    REPEAT: Array.from(studentActions.values()).filter((a) => a.action === "REPEAT").length,
    GRADUATE: Array.from(studentActions.values()).filter((a) => a.action === "GRADUATE").length,
    LEFT_SCHOOL: Array.from(studentActions.values()).filter((a) => a.action === "LEFT_SCHOOL").length,
    NEEDS_DECISION: Array.from(studentActions.values()).filter((a) => a.action === "NEEDS_DECISION").length,
  };

  if (sessionsLoading) {
    return (
      <div className="mx-auto max-w-[1500px] space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin/dashboard")}>
            <ArrowRight className="size-4 rotate-180" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Student Promotion</h1>
            <p className="text-sm text-muted-foreground">Loading...</p>
          </div>
        </div>
        <Card>
          <CardContent className="p-6">
            <Loader2 className="size-8 animate-spin mx-auto" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/admin/dashboard")}>
          <ArrowRight className="size-4 rotate-180" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Student Promotion</h1>
          <p className="text-sm text-muted-foreground">Manual student promotion with review and approval</p>
        </div>
      </div>

      {step === "select" && (
        <>
          {/* Session Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="size-5" />
                Select Academic Session
              </CardTitle>
              <CardDescription>
                Choose the session to promote students from. All 3 terms must be completed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2 max-w-md">
                <label className="text-sm font-medium">Academic Session</label>
                <Select value={selectedSessionId} onValueChange={setSelectedSessionId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a session" />
                  </SelectTrigger>
                  <SelectContent>
                    {sessions.map((session: AcademicSession) => (
                      <SelectItem key={session.id} value={session.id}>
                        {session.session} ({session.status})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedSession && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">Terms Status:</span>
                    <Badge variant={isReady ? "default" : "secondary"}>
                      {completedTerms.length}/3 Completed
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedSession.terms.map((term: any) => (
                      <Badge
                        key={term.id}
                        variant={term.status === "COMPLETED" ? "default" : "outline"}
                      >
                        {term.term.replace("_", " ")} - {term.status}
                      </Badge>
                    ))}
                  </div>
                  {!isReady && (
                    <Alert className="mt-3">
                      <AlertTriangle className="size-4" />
                      <AlertDescription>
                        All 3 terms must be completed before promotion can run.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}

              <Button
                onClick={handleLoadPreview}
                disabled={!selectedSessionId || !isReady || previewMutation.isPending}
              >
                {previewMutation.isPending ? (
                  <Loader2 className="size-4 mr-2 animate-spin" />
                ) : (
                  <Users className="size-4 mr-2" />
                )}
                Load Promotion Preview
              </Button>
            </CardContent>
          </Card>
        </>
      )}

      {step === "preview" && (
        <>
          {/* Controls */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="size-5" />
                Promotion Preview
              </CardTitle>
              <CardDescription>
                Review and customize promotion actions for each student
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-4">
                <div className="grid gap-2 max-w-md">
                  <label className="text-sm font-medium">Filter by Class</label>
                  <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Classes" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All Classes</SelectItem>
                      {classes.map((cls: any) => (
                        <SelectItem key={cls.id} value={cls.id}>
                          {cls.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-5">
                <div className="p-3 border rounded-lg bg-blue-50">
                  <div className="text-sm text-muted-foreground">Promote</div>
                  <p className="text-xl font-bold">{actionCounts.PROMOTE}</p>
                </div>
                <div className="p-3 border rounded-lg bg-yellow-50">
                  <div className="text-sm text-muted-foreground">Repeat</div>
                  <p className="text-xl font-bold">{actionCounts.REPEAT}</p>
                </div>
                <div className="p-3 border rounded-lg bg-purple-50">
                  <div className="text-sm text-muted-foreground">Graduate</div>
                  <p className="text-xl font-bold">{actionCounts.GRADUATE}</p>
                </div>
                <div className="p-3 border rounded-lg bg-red-50">
                  <div className="text-sm text-muted-foreground">Left School</div>
                  <p className="text-xl font-bold">{actionCounts.LEFT_SCHOOL}</p>
                </div>
                <div className="p-3 border rounded-lg bg-gray-50">
                  <div className="text-sm text-muted-foreground">Needs Decision</div>
                  <p className="text-xl font-bold">{actionCounts.NEEDS_DECISION}</p>
                </div>
              </div>

              {actionCounts.NEEDS_DECISION > 0 && (
                <Alert className="bg-yellow-50 border-yellow-200">
                  <AlertTriangle className="size-4 text-yellow-600" />
                  <AlertDescription className="text-yellow-800">
                    {actionCounts.NEEDS_DECISION} students need decisions before execution.
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2 flex-wrap">
                <Button onClick={handleReset} variant="outline">
                  Back
                </Button>
                <Button
                  onClick={() => handleMarkAllP5("PROMOTE")}
                  variant="outline"
                  size="sm"
                >
                  Mark All P5 as Promote
                </Button>
                <Button
                  onClick={() => handleMarkAllP5("REPEAT")}
                  variant="outline"
                  size="sm"
                >
                  Mark All P5 as Repeat
                </Button>
                <Button
                  onClick={() => handleMarkAllP5("LEFT_SCHOOL")}
                  variant="outline"
                  size="sm"
                >
                  Mark All P5 as Left School
                </Button>
                <Button
                  onClick={handleExecute}
                  disabled={executeMutation.isPending || actionCounts.NEEDS_DECISION > 0}
                  className="ml-auto"
                >
                  {executeMutation.isPending ? (
                    <Loader2 className="size-4 mr-2 animate-spin" />
                  ) : (
                    <ArrowUpCircle className="size-4 mr-2" />
                  )}
                  Execute Promotion
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Student List */}
          <Card>
            <CardHeader>
              <CardTitle>Students ({filteredPreview.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {filteredPreview.map((student) => {
                  const action = studentActions.get(student.studentId);
                  return (
                    <div
                      key={student.studentId}
                      className="flex items-center gap-4 p-3 border rounded-lg hover:bg-gray-50"
                    >
                      <div className="flex-1">
                        <div className="font-medium">
                          {student.firstName} {student.lastName}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {student.admissionNumber} • {student.currentClass}
                        </div>
                      </div>
                      <Badge variant="outline">{student.currentLevel}</Badge>
                      <ArrowRight className="size-4 text-muted-foreground" />
                      <Badge variant="outline">{student.nextLevel || "N/A"}</Badge>
                      <Select
                        value={action?.action || "NEEDS_DECISION"}
                        onValueChange={(value) => handleActionChange(student.studentId, value)}
                      >
                        <SelectTrigger className="w-[140px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="PROMOTE">
                            <div className="flex items-center gap-2">
                              <ArrowUpCircle className="size-3 text-blue-600" />
                              Promote
                            </div>
                          </SelectItem>
                          <SelectItem value="REPEAT">
                            <div className="flex items-center gap-2">
                              <ArrowDownCircle className="size-3 text-yellow-600" />
                              Repeat
                            </div>
                          </SelectItem>
                          <SelectItem value="GRADUATE">
                            <div className="flex items-center gap-2">
                              <GraduationCap className="size-3 text-purple-600" />
                              Graduate
                            </div>
                          </SelectItem>
                          <SelectItem value="LEFT_SCHOOL">
                            <div className="flex items-center gap-2">
                              <XCircle className="size-3 text-red-600" />
                              Left School
                            </div>
                          </SelectItem>
                          <SelectItem value="NEEDS_DECISION">
                            <div className="flex items-center gap-2">
                              <AlertTriangle className="size-3 text-gray-600" />
                              Needs Decision
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {step === "result" && executionResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="size-5 text-green-600" />
              Promotion Complete
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-5">
              <div className="p-4 border rounded-lg bg-blue-50">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                  <ArrowUpCircle className="size-4" />
                  Promoted
                </div>
                <p className="text-2xl font-bold">{executionResult.promoted}</p>
              </div>
              <div className="p-4 border rounded-lg bg-yellow-50">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                  <ArrowDownCircle className="size-4" />
                  Repeated
                </div>
                <p className="text-2xl font-bold">{executionResult.repeated}</p>
              </div>
              <div className="p-4 border rounded-lg bg-purple-50">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                  <GraduationCap className="size-4" />
                  Graduated
                </div>
                <p className="text-2xl font-bold">{executionResult.graduated}</p>
              </div>
              <div className="p-4 border rounded-lg bg-red-50">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                  <XCircle className="size-4" />
                  Left School
                </div>
                <p className="text-2xl font-bold">{executionResult.leftSchool}</p>
              </div>
              <div className="p-4 border rounded-lg bg-gray-50">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                  <Users className="size-4" />
                  Total
                </div>
                <p className="text-2xl font-bold">{executionResult.total}</p>
              </div>
            </div>

            <Alert className="bg-blue-50 border-blue-200">
              <CheckCircle className="size-4 text-blue-600" />
              <AlertDescription className="text-blue-800">
                Promotion completed successfully. Students have been enrolled in the next academic session.
                Class enrollments have been created with PENDING status. Use the "Start Next Term" feature
                to activate enrollments when the new session begins.
              </AlertDescription>
            </Alert>

            <Button onClick={handleReset} variant="outline" className="w-full">
              Process Another Session
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Error Display */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
