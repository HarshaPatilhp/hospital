import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { PERMISSIONS } from '../types/rbac.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const analyticsRouter = Router();

analyticsRouter.use(authenticate);

analyticsRouter.get('/dashboard', requirePermission(PERMISSIONS.ANALYTICS_VIEW), async (req, res, next) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const departmentFilter =
      typeof req.query.departmentId === 'string' && req.query.departmentId ? req.query.departmentId : undefined;

    const [
      totalPatients,
      todayAppointments,
      waitingVisits,
      completedConsultations,
      cancelledAppointments,
      activeAdmissions,
      availableBeds,
      occupiedBeds,
      pendingLabOrders,
      pendingInvoices,
      todayPayments,
      allPaidPayments,
      departmentGroups,
      medicines,
      publishedLabOrders,
      doctorCount,
    ] = await Promise.all([
      prisma.patient.count({ where: { deletedAt: null } }),
      prisma.appointment.count({
        where: { scheduledStart: { gte: todayStart, lte: todayEnd }, ...(departmentFilter ? { departmentId: departmentFilter } : {}) },
      }),
      prisma.patientVisit.count({ where: { status: { in: ['REGISTERED', 'WAITING'] } } }),
      prisma.patientVisit.count({ where: { status: 'COMPLETED' } }),
      prisma.appointment.count({ where: { status: 'CANCELLED', ...(departmentFilter ? { departmentId: departmentFilter } : {}) } }),
      prisma.admission.count({
        where: { status: { in: ['ADMITTED', 'TRANSFERRED', 'DISCHARGE_PLANNED'] }, ...(departmentFilter ? { departmentId: departmentFilter } : {}) },
      }),
      prisma.bed.count({ where: { status: 'AVAILABLE' } }),
      prisma.bed.count({ where: { status: 'OCCUPIED' } }),
      prisma.laboratoryOrder.count({ where: { status: { notIn: ['VERIFIED', 'PUBLISHED', 'CANCELLED'] } } }),
      prisma.invoice.findMany({ where: { status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] } }, select: { balanceDue: true } }),
      prisma.payment.aggregate({ where: { status: 'SUCCESS', paidAt: { gte: todayStart, lte: todayEnd } }, _sum: { amount: true } }),
      prisma.payment.aggregate({ where: { status: 'SUCCESS' }, _sum: { amount: true } }),
      prisma.department.findMany({
        where: { isActive: true },
        select: { id: true, name: true, _count: { select: { appointments: true, admissions: true, doctors: true } } },
      }),
      prisma.medicineCatalog.findMany({ where: { isActive: true }, include: { inventory: true } }),
      prisma.laboratoryOrder.findMany({ where: { publishedAt: { not: null } }, select: { orderedAt: true, publishedAt: true }, take: 50 }),
      prisma.doctor.count({ where: { isActive: true } }),
    ]);

    const outstandingBalance = pendingInvoices.reduce((sum, inv) => sum + Number(inv.balanceDue), 0);
    const lowStockCount = medicines.filter((m) => (m.inventory?.totalAvailable ?? 0) <= m.reorderLevel).length;
    const avgLabTurnaroundHours =
      publishedLabOrders.length > 0
        ? Number(
            (
              publishedLabOrders.reduce((sum, o) => sum + Math.max(0, (o.publishedAt!.getTime() - o.orderedAt.getTime()) / (1000 * 60 * 60)), 0) /
              publishedLabOrders.length
            ).toFixed(1)
          )
        : 0;
    const totalBeds = availableBeds + occupiedBeds;
    const bedOccupancyPercent = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

    sendSuccess(res, {
      kpis: {
        totalPatients,
        todayAppointments,
        waitingPatients: waitingVisits,
        completedConsultations,
        cancelledAppointments,
        activeAdmissions,
        availableBeds,
        occupiedBeds,
        bedOccupancyPercent,
        pendingLabOrders,
        pendingBillsCount: pendingInvoices.length,
        outstandingBalance: Number(outstandingBalance.toFixed(2)),
        dailyRevenue: Number(todayPayments._sum.amount ?? 0),
        totalRevenue: Number(allPaidPayments._sum.amount ?? 0),
        lowStockCount,
        activeDoctors: doctorCount,
        avgLabTurnaroundHours,
      },
      departmentActivity: departmentGroups.map((d) => ({
        id: d.id,
        name: d.name,
        appointmentsCount: d._count.appointments,
        admissionsCount: d._count.admissions,
        doctorsCount: d._count.doctors,
      })),
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/export', requirePermission(PERMISSIONS.ANALYTICS_VIEW), async (_req, res, next) => {
  try {
    const appointments = await prisma.appointment.findMany({
      include: {
        department: { select: { name: true } },
        doctor: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { scheduledStart: 'desc' },
      take: 500,
    });
    const header = 'AppointmentCode,Department,Doctor,Type,Status,ScheduledStart\n';
    const rows = appointments
      .map((a) => [a.appointmentCode, `"${a.department.name}"`, `"${a.doctor.user.fullName}"`, a.appointmentType, a.status, a.scheduledStart.toISOString()].join(','))
      .join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="suvidha-operational-report.csv"');
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
});
