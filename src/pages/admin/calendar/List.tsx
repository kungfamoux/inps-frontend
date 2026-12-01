import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/api/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar, Plus, Trash2, Loader2 } from "lucide-react";

interface Holiday {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  type: string;
}

interface SchoolCalendar {
  id: string;
  academicYear: string;
  term: string;
  startDate: string;
  endDate: string;
  isCurrentTerm: boolean;
  holidays: Holiday[];
}

interface PublicHoliday {
  date: string;
  name: string;
  localName: string;
  countryCode: string;
  fixed: boolean;
  global: boolean;
  counties: string[] | null;
  launchYear: number | null;
  type: string;
}

export default function CalendarList() {
  const queryClient = useQueryClient();
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");
  const [showAddCalendar, setShowAddCalendar] = useState(false);
  const [showAddHoliday, setShowAddHoliday] = useState(false);
  const [selectedCalendar, setSelectedCalendar] = useState<SchoolCalendar | null>(null);

  // Fetch calendars
  const { data: calendarsData, isLoading: calendarsLoading } = useQuery({
    queryKey: ["calendars", selectedYear, selectedTerm],
    queryFn: () => adminApi.getAllCalendars(
      selectedYear ? { academicYear: selectedYear, term: selectedTerm } : undefined
    ),
  });

  const calendars = calendarsData?.data || [];

  // Fetch public holidays for current year
  const currentYear = new Date().getFullYear().toString();
  const { data: publicHolidays, isLoading: publicHolidaysLoading } = useQuery({
    queryKey: ["publicHolidays", currentYear],
    queryFn: async () => {
      const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${currentYear}/NG`);
      if (!response.ok) throw new Error("Failed to fetch public holidays");
      return response.json() as Promise<PublicHoliday[]>;
    },
  });

  // Add calendar mutation
  const addCalendarMutation = useMutation({
    mutationFn: (data: { academicYear: string; term: string; startDate: string; endDate: string }) =>
      adminApi.createCalendar(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendars"] });
      setShowAddCalendar(false);
    },
  });

  // Add holiday mutation
  const addHolidayMutation = useMutation({
    mutationFn: (data: { calendarId: string; name: string; startDate: string; endDate: string; type: string }) =>
      adminApi.addHoliday(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendars"] });
      setShowAddHoliday(false);
    },
  });

  // Delete holiday mutation
  const deleteHolidayMutation = useMutation({
    mutationFn: (holidayId: string) => adminApi.deleteHoliday(holidayId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendars"] });
    },
  });

  const handleAddCalendar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    addCalendarMutation.mutate({
      academicYear: formData.get("academicYear") as string,
      term: formData.get("term") as string,
      startDate: formData.get("startDate") as string,
      endDate: formData.get("endDate") as string,
    });
  };

  const handleAddHoliday = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCalendar) return;
    const formData = new FormData(e.currentTarget);
    addHolidayMutation.mutate({
      calendarId: selectedCalendar.id,
      name: formData.get("name") as string,
      startDate: formData.get("startDate") as string,
      endDate: formData.get("endDate") as string,
      type: formData.get("type") as string,
    });
  };

  const handleDeleteHoliday = (holidayId: string) => {
    if (confirm("Are you sure you want to delete this holiday?")) {
      deleteHolidayMutation.mutate(holidayId);
    }
  };

  const getHolidayTypeColor = (type: string) => {
    switch (type) {
      case "PUBLIC": return "bg-blue-100 text-blue-800";
      case "SCHOOL": return "bg-green-100 text-green-800";
      case "RELIGIOUS": return "bg-purple-100 text-purple-800";
      case "EXAM": return "bg-orange-100 text-orange-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  if (calendarsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="size-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Academic Calendar</h1>
          <p className="text-sm text-muted-foreground">Manage school holidays and events</p>
        </div>
        <Dialog open={showAddCalendar} onOpenChange={setShowAddCalendar}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 size-4" />
              Add Calendar
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create School Calendar</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddCalendar} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="academicYear">Academic Year</Label>
                <Input id="academicYear" name="academicYear" placeholder="2026/2027" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="term">Term</Label>
                <Select name="term" required>
                  <SelectTrigger>
                    <SelectValue placeholder="Select term" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FIRST_TERM">First Term</SelectItem>
                    <SelectItem value="SECOND_TERM">Second Term</SelectItem>
                    <SelectItem value="THIRD_TERM">Third Term</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date</Label>
                <Input id="startDate" name="startDate" type="date" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">End Date</Label>
                <Input id="endDate" name="endDate" type="date" required />
              </div>
              <Button type="submit" className="w-full" disabled={addCalendarMutation.isPending}>
                {addCalendarMutation.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                Create Calendar
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="flex-1">
              <Label htmlFor="yearFilter">Academic Year</Label>
              <Input
                id="yearFilter"
                placeholder="2026/2027"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="termFilter">Term</Label>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger>
                  <SelectValue placeholder="All terms" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All terms</SelectItem>
                  <SelectItem value="FIRST_TERM">First Term</SelectItem>
                  <SelectItem value="SECOND_TERM">Second Term</SelectItem>
                  <SelectItem value="THIRD_TERM">Third Term</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Nigeria Public Holidays */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="size-5" />
            Nigeria Public Holidays ({currentYear})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {publicHolidaysLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : publicHolidays && publicHolidays.length > 0 ? (
            <div className="space-y-2">
              {publicHolidays.map((holiday: PublicHoliday) => (
                <div key={holiday.date} className="flex items-center justify-between p-3 border rounded-lg bg-blue-50">
                  <div className="flex items-center gap-3">
                    <Badge className="bg-blue-100 text-blue-800">
                      PUBLIC
                    </Badge>
                    <div>
                      <p className="font-medium">{holiday.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(holiday.date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No public holidays found</p>
          )}
        </CardContent>
      </Card>

      {/* School Calendars */}
      {calendars.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Calendar className="mx-auto size-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No school calendars found</p>
            <p className="text-sm text-muted-foreground mt-2">Click "Add Calendar" to create one</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {calendars.map((calendar: SchoolCalendar) => (
            <Card key={calendar.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {calendar.academicYear} - {calendar.term.replace(/_/g, " ")}
                      {calendar.isCurrentTerm && <Badge variant="default">Current</Badge>}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      {new Date(calendar.startDate).toLocaleDateString()} - {new Date(calendar.endDate).toLocaleDateString()}
                    </p>
                  </div>
                  <Dialog open={showAddHoliday && selectedCalendar?.id === calendar.id} onOpenChange={(open) => {
                    setShowAddHoliday(open);
                    if (open) setSelectedCalendar(calendar);
                  }}>
                    <DialogTrigger asChild>
                      <Button size="sm" onClick={() => setSelectedCalendar(calendar)}>
                        <Plus className="mr-2 size-4" />
                        Add School Holiday
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add School Holiday</DialogTitle>
                      </DialogHeader>
                      <form onSubmit={handleAddHoliday} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="name">Holiday Name</Label>
                          <Input id="name" name="name" placeholder="School Break" required />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="startDate">Start Date</Label>
                          <Input id="startDate" name="startDate" type="date" required />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="endDate">End Date</Label>
                          <Input id="endDate" name="endDate" type="date" required />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="type">Type</Label>
                          <Select name="type" required>
                            <SelectTrigger>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="SCHOOL">School Holiday</SelectItem>
                              <SelectItem value="RELIGIOUS">Religious Holiday</SelectItem>
                              <SelectItem value="EXAM">Exam Period</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Button type="submit" className="w-full" disabled={addHolidayMutation.isPending}>
                          {addHolidayMutation.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                          Add Holiday
                        </Button>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {/* Stored School Holidays */}
                {calendar.holidays && calendar.holidays.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-muted-foreground">School Holidays</p>
                    {calendar.holidays.map((holiday: Holiday) => (
                      <div key={holiday.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex items-center gap-3">
                          <Badge className={getHolidayTypeColor(holiday.type)}>
                            {holiday.type}
                          </Badge>
                          <div>
                            <p className="font-medium">{holiday.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(holiday.startDate).toLocaleDateString()} - {new Date(holiday.endDate).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteHoliday(holiday.id)}
                          disabled={deleteHolidayMutation.isPending}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No school holidays added yet</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
