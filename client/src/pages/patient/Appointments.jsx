import { useEffect, useState } from 'react';
import { APPOINTMENT_ERRORS } from '../../utils/appointmentValidationMessages';
import { appointmentService } from '../../services/appointmentService';
import { userService } from '../../services/userService';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Label } from '../../components/Label';
import { format } from 'date-fns';
import { Calendar, Clock, User, X } from 'lucide-react';

const initialFormData = {
  doctor: '',
  appointmentDate: '',
  appointmentTime: '',
  reason: '',
  symptoms: '',
};

const validate = (data) => {
  const errs = { doctor: '', date: '', time: '', reason: '' };

  if (!data.doctor)
    errs.doctor = APPOINTMENT_ERRORS.DOCTOR_REQUIRED;

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  if (!data.appointmentDate) {
    errs.date = APPOINTMENT_ERRORS.DATE_REQUIRED;
  } else {
    const selected = new Date(data.appointmentDate);
    selected.setHours(0, 0, 0, 0);
    if (selected < todayStart) {
      errs.date = APPOINTMENT_ERRORS.DATE_IN_PAST;
    } else if (selected.getTime() === todayStart.getTime() && now.getHours() >= 17) {
      errs.date = APPOINTMENT_ERRORS.DATE_NO_SLOTS_TODAY;
    }
  }

  if (!data.appointmentTime) {
    errs.time = APPOINTMENT_ERRORS.TIME_REQUIRED;
  } else {
    const [h, m] = data.appointmentTime.split(':').map(Number);
    if (h < 9 || h >= 17) {
      errs.time = APPOINTMENT_ERRORS.TIME_OUTSIDE_HOURS;
    } else if (data.appointmentDate) {
      const selected = new Date(data.appointmentDate);
      selected.setHours(0, 0, 0, 0);
      if (selected.getTime() === todayStart.getTime()) {
        if (h < now.getHours() || (h === now.getHours() && m <= now.getMinutes())) {
          errs.time = APPOINTMENT_ERRORS.TIME_PASSED_TODAY;
        }
      }
    }
  }

  if (data.reason.length < 10)
    errs.reason = APPOINTMENT_ERRORS.REASON_TOO_SHORT;

  return errs;
};

export const Appointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState(() => validate(initialFormData));
  const [touched, setTouched] = useState({});
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    fetchAppointments();
    fetchDoctors();
  }, []);

  const fetchAppointments = async () => {
    try {
      const { appointments: data } = await appointmentService.getAll();
      setAppointments(data);
    } catch (error) {
      console.error('Failed to fetch appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const { users } = await userService.getAll({ role: 'doctor' });
      setDoctors(users);
    } catch (error) {
      console.error('Failed to fetch doctors:', error);
    }
  };

  const isFormValid = Object.values(errors).every(e => e === '');

  const minDate = (() => {
    const d = new Date();
    if (d.getHours() >= 17) d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  })();

  const handleChange = (field, value) => {
    const updated = { ...formData, [field]: value };
    setFormData(updated);
    setErrors(validate(updated));
    setTouched(prev => ({ ...prev, [field]: true }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await appointmentService.create(formData);
      setShowForm(false);
      setFormData(initialFormData);
      setErrors(validate(initialFormData));
      setTouched({});
      setSuccessMessage('Appointment booked successfully!');
      fetchAppointments();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to create appointment');
    }
  };

  const handleCancel = async (id) => {
    if (window.confirm('Are you sure you want to cancel this appointment?')) {
      try {
        await appointmentService.update(id, { status: 'cancelled' });
        fetchAppointments();
      } catch (error) {
        alert(error.response?.data?.message || 'Failed to cancel appointment');
      }
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'completed':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'cancelled':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">My Appointments</h1>
          <p className="text-muted-foreground mt-2">Manage your medical appointments</p>
        </div>
        <Button onClick={() => { setShowForm(!showForm); setSuccessMessage(''); }}>
          Book Appointment
        </Button>
      </div>

      {successMessage && (
        <div className="p-4 bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 rounded-lg flex justify-between items-center">
          <span>{successMessage}</span>
          <button onClick={() => setSuccessMessage('')} className="ml-4 font-bold">✕</button>
        </div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Book New Appointment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="doctor">Doctor</Label>
                  <select
                    id="doctor"
                    className={`flex h-10 w-full rounded-md border bg-background px-3 py-2 text-sm ${touched.doctor && errors.doctor ? 'border-red-500' : 'border-input'}`}
                    value={formData.doctor}
                    onChange={(e) => handleChange('doctor', e.target.value)}
                    onBlur={() => setTouched(prev => ({ ...prev, doctor: true }))}
                  >
                    <option value="">Select a doctor</option>
                    {doctors.map((doctor) => (
                      <option key={doctor._id} value={doctor._id}>
                        {doctor.name} {doctor.specialization && `- ${doctor.specialization}`}
                      </option>
                    ))}
                  </select>
                  {touched.doctor && errors.doctor && <p className="text-sm text-red-500 mt-1">{errors.doctor}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="appointmentDate">Date</Label>
                  <Input
                    id="appointmentDate"
                    type="date"
                    value={formData.appointmentDate}
                    onChange={(e) => handleChange('appointmentDate', e.target.value)}
                    className={touched.appointmentDate && errors.date ? 'border-red-500' : ''}
                    min={minDate}
                  />
                  {touched.appointmentDate && errors.date && <p className="text-sm text-red-500 mt-1">{errors.date}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="appointmentTime">Time</Label>
                  <Input
                    id="appointmentTime"
                    type="time"
                    value={formData.appointmentTime}
                    onChange={(e) => handleChange('appointmentTime', e.target.value)}
                    className={touched.appointmentTime && errors.time ? 'border-red-500' : ''}
                  />
                  {touched.appointmentTime && errors.time && <p className="text-sm text-red-500 mt-1">{errors.time}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Input
                    id="reason"
                    value={formData.reason}
                    onChange={(e) => handleChange('reason', e.target.value)}
                    placeholder="Brief reason for visit"
                    className={touched.reason && errors.reason ? 'border-red-500' : ''}
                  />
                  {touched.reason && errors.reason && <p className="text-sm text-red-500 mt-1">{errors.reason}</p>}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="symptoms">Symptoms (Optional)</Label>
                <textarea
                  id="symptoms"
                  className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={formData.symptoms}
                  onChange={(e) => handleChange('symptoms', e.target.value)}
                  placeholder="Describe your symptoms..."
                />
              </div>
              <div className="flex space-x-2">
                <Button type="submit" disabled={!isFormValid}>Book Appointment</Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4">
        {appointments.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-muted-foreground">No appointments found</p>
            </CardContent>
          </Card>
        ) : (
          appointments.map((appointment) => (
            <Card key={appointment._id}>
              <CardContent className="pt-6">
                <div className="flex justify-between items-start">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <User className="h-5 w-5 text-muted-foreground" />
                      <span className="font-semibold">
                        Dr. {appointment.doctor?.name}
                      </span>
                      {appointment.doctor?.specialization && (
                        <span className="text-sm text-muted-foreground">
                          - {appointment.doctor.specialization}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                      <div className="flex items-center space-x-1">
                        <Calendar className="h-4 w-4" />
                        <span>{format(new Date(appointment.appointmentDate), 'MMM dd, yyyy')}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Clock className="h-4 w-4" />
                        <span>{appointment.appointmentTime}</span>
                      </div>
                    </div>
                    {appointment.reason && (
                      <p className="text-sm">{appointment.reason}</p>
                    )}
                    {appointment.symptoms && (
                      <p className="text-sm text-muted-foreground">
                        Symptoms: {appointment.symptoms}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end space-y-2">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(appointment.status)}`}>
                      {appointment.status}
                    </span>
                    {appointment.status !== 'cancelled' && appointment.status !== 'completed' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCancel(appointment._id)}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

