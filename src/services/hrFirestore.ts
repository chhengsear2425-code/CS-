import { User } from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  AttendanceRecord,
  Department,
  KpiGoal,
  LeaveRequest,
  LmsCourse,
  StaffMember,
} from '../types/hr';

const AVATAR_TONES = [
  'bg-blue-50 text-blue-700 border-blue-200',
  'bg-emerald-50 text-emerald-700 border-emerald-200',
  'bg-indigo-50 text-indigo-700 border-indigo-200',
  'bg-amber-50 text-amber-700 border-amber-200',
  'bg-sky-50 text-sky-700 border-sky-200',
];

function clampStr(value: string, maxLen: number, fallback = '—'): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function computeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${Array.from(parts[0])[0] || ''}${Array.from(parts[1])[0] || ''}`.slice(0, 8);
  }
  return Array.from(fullName.trim()).slice(0, 2).join('') || 'HR';
}

export async function checkIsAdmin(user: User): Promise<boolean> {
  if (
    user.emailVerified &&
    user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  ) {
    return true;
  }
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchUserProfile(uid: string): Promise<StaffMember | null> {
  const userPath = `users/${uid}`;
  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    if (!profileSnap.exists()) return null;

    const data = profileSnap.data();
    let email = '';
    let phone = '—';

    try {
      const privateSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      if (privateSnap.exists()) {
        const priv = privateSnap.data();
        email = typeof priv.email === 'string' ? priv.email : '';
        phone = typeof priv.phone === 'string' ? priv.phone : '—';
      }
    } catch {
      // Private doc might not be readable if non-owner non-admin
    }

    return {
      id: profileSnap.id,
      employeeCode: String(data.employeeCode || 'HRC-NEW'),
      name: String(data.name || ''),
      latinName: String(data.latinName || data.name || ''),
      initials: String(data.initials || 'HR'),
      avatarUrl: typeof data.avatarUrl === 'string' && data.avatarUrl ? data.avatarUrl : undefined,
      avatarTone: String(data.avatarTone || AVATAR_TONES[0]),
      role: String(data.role || 'បុគ្គលិក'),
      department: data.department as Department,
      email,
      phone,
      status: data.status === 'សាកល្បងការងារ' ? 'សាកល្បងការងារ' : 'កំពុងបម្រើការ',
      contractDate: String(data.contractDate || '២២ ធ្នូ ២០២៦'),
      manager: String(data.manager || 'ចាន់ ធីតា'),
      location: String(data.location || 'ការិយាល័យកណ្តាល ភ្នំពេញ'),
      kpiScore: typeof data.kpiScore === 'number' ? data.kpiScore : 85,
      completedCourses: Array.isArray(data.completedCourses)
        ? data.completedCourses.filter((c): c is string => typeof c === 'string')
        : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export interface CreateAccountInput {
  user: User;
  name: string;
  department: Department;
  role: string;
  phone: string;
  location: string;
}

export async function createUserAccountAtomically(
  input: CreateAccountInput
): Promise<StaffMember> {
  const { user } = input;
  const uid = user.uid;
  const cleanName = clampStr(input.name, 100, user.displayName || 'សមាជិកថ្មី');
  const cleanRole = clampStr(input.role, 100, 'បុគ្គលិក');
  const cleanPhone = clampStr(input.phone, 40, '012 000 000');
  const cleanLocation = clampStr(input.location, 120, 'ការិយាល័យកណ្តាល ភ្នំពេញ');
  const cleanEmail = clampStr(user.email || 'user@gmail.com', 160);
  const employeeCode = `HRC-${uid.slice(0, 5).toUpperCase()}`;
  const initials = computeInitials(cleanName);
  const avatarTone = AVATAR_TONES[uid.charCodeAt(0) % AVATAR_TONES.length];
  const avatarUrl = user.photoURL ? clampStr(user.photoURL, 500, '') : '';

  const profilePayload: Record<string, unknown> = {
    uid,
    employeeCode,
    name: cleanName,
    latinName: cleanName,
    initials,
    avatarTone,
    role: cleanRole,
    department: input.department,
    status: 'កំពុងបម្រើការ',
    contractDate: '២២ ធ្នូ ២០២៦',
    manager: 'ចាន់ ធីតា',
    location: cleanLocation,
    kpiScore: 85,
    completedCourses: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (avatarUrl) {
    profilePayload.avatarUrl = avatarUrl;
  }

  const privatePayload = {
    uid,
    email: cleanEmail,
    phone: cleanPhone,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), profilePayload);
  batch.set(doc(db, 'users', uid, 'private', 'info'), privatePayload);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return {
    id: uid,
    employeeCode,
    name: cleanName,
    latinName: cleanName,
    initials,
    avatarUrl: avatarUrl || undefined,
    avatarTone,
    role: cleanRole,
    department: input.department,
    email: cleanEmail,
    phone: cleanPhone,
    status: 'កំពុងបម្រើការ',
    contractDate: '២២ ធ្នូ ២០២៦',
    manager: 'ចាន់ ធីតា',
    location: cleanLocation,
    kpiScore: 85,
    completedCourses: [],
  };
}

export async function createStaffByAdmin(
  member: Omit<StaffMember, 'id' | 'employeeCode' | 'initials' | 'avatarTone'>
): Promise<StaffMember> {
  const docId = `staff_${Date.now()}`;
  const employeeCode = `HRC-${String(Date.now()).slice(-4)}`;
  const cleanName = clampStr(member.name, 100);
  const initials = computeInitials(cleanName);
  const avatarTone = AVATAR_TONES[Math.floor(Math.random() * AVATAR_TONES.length)];

  const profilePayload: Record<string, unknown> = {
    uid: docId,
    employeeCode,
    name: cleanName,
    latinName: clampStr(member.latinName || cleanName, 100),
    initials,
    avatarTone,
    role: clampStr(member.role, 100),
    department: member.department,
    status: member.status,
    contractDate: clampStr(member.contractDate, 60, '២២ ធ្នូ ២០២៦'),
    manager: clampStr(member.manager, 100, 'ចាន់ ធីតា'),
    location: clampStr(member.location, 120, 'ការិយាល័យកណ្តាល ភ្នំពេញ'),
    kpiScore: Math.max(0, Math.min(100, Math.round(member.kpiScore || 85))),
    completedCourses: (member.completedCourses || []).slice(0, 20),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (member.avatarUrl && member.avatarUrl.length <= 120000) {
    profilePayload.avatarUrl = member.avatarUrl;
  }

  const privatePayload = {
    uid: docId,
    email: clampStr(member.email, 160),
    phone: clampStr(member.phone, 40, '012 000 000'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', docId), profilePayload);
  batch.set(doc(db, 'users', docId, 'private', 'info'), privatePayload);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${docId}`);
  }

  return {
    ...member,
    id: docId,
    employeeCode,
    initials,
    avatarTone,
  };
}

export interface WorkspaceCloudData {
  users: StaffMember[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  kpiGoals: KpiGoal[];
  lmsProgress: Record<string, { progress: number; certified: boolean; quizScore?: number }>;
}

export async function loadWorkspaceData(
  uid: string,
  isAdmin: boolean
): Promise<WorkspaceCloudData> {
  // 1. Users (admin loads up to 50; employee loads own profile)
  const users: StaffMember[] = [];
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, 'users'), limit(50)));
      for (const d of snap.docs) {
        const data = d.data();
        let email = '—';
        let phone = '—';
        try {
          const privSnap = await getDoc(doc(db, 'users', d.id, 'private', 'info'));
          if (privSnap.exists()) {
            email = String(privSnap.data().email || '—');
            phone = String(privSnap.data().phone || '—');
          }
        } catch {
          // Ignore missing private doc
        }
        users.push({
          id: d.id,
          employeeCode: String(data.employeeCode || 'HRC'),
          name: String(data.name || ''),
          latinName: String(data.latinName || data.name || ''),
          initials: String(data.initials || 'HR'),
          avatarUrl: typeof data.avatarUrl === 'string' && data.avatarUrl ? data.avatarUrl : undefined,
          avatarTone: String(data.avatarTone || AVATAR_TONES[0]),
          role: String(data.role || ''),
          department: data.department as Department,
          email,
          phone,
          status: data.status === 'សាកល្បងការងារ' ? 'សាកល្បងការងារ' : 'កំពុងបម្រើការ',
          contractDate: String(data.contractDate || '២២ ធ្នូ ២០២៦'),
          manager: String(data.manager || 'ចាន់ ធីតា'),
          location: String(data.location || 'ការិយាល័យកណ្តាល ភ្នំពេញ'),
          kpiScore: typeof data.kpiScore === 'number' ? data.kpiScore : 85,
          completedCourses: Array.isArray(data.completedCourses) ? data.completedCourses : [],
        });
      }
    } else {
      const own = await fetchUserProfile(uid);
      if (own) users.push(own);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  // 2. Attendance
  const attendance: AttendanceRecord[] = [];
  try {
    const attQuery = isAdmin
      ? query(collection(db, 'attendance'), limit(50))
      : query(collection(db, 'attendance'), where('userId', '==', uid), limit(30));
    const snap = await getDocs(attQuery);
    snap.docs.forEach((d) => {
      const data = d.data();
      attendance.push({
        id: d.id,
        staffId: String(data.userId || ''),
        name: String(data.name || ''),
        department: data.department as Department,
        checkIn: String(data.checkIn || '—'),
        checkOut: String(data.checkOut || '—'),
        status: data.status,
        date: String(data.date || 'ថ្ងៃនេះ'),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }

  // 3. Leave requests
  const leaveRequests: LeaveRequest[] = [];
  try {
    const lvQuery = isAdmin
      ? query(collection(db, 'leaveRequests'), limit(50))
      : query(collection(db, 'leaveRequests'), where('userId', '==', uid), limit(30));
    const snap = await getDocs(lvQuery);
    snap.docs.forEach((d) => {
      const data = d.data();
      leaveRequests.push({
        id: d.id,
        staffName: String(data.staffName || ''),
        department: data.department as Department,
        leaveType: data.leaveType,
        startDate: String(data.startDate || ''),
        endDate: String(data.endDate || ''),
        days: typeof data.days === 'number' ? data.days : 1,
        reason: String(data.reason || ''),
        status: data.status,
        submittedAt: String(data.submittedAt || 'ថ្ងៃនេះ'),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaveRequests');
  }

  // 4. KPI Goals
  const kpiGoals: KpiGoal[] = [];
  try {
    const kpiQuery = isAdmin
      ? query(collection(db, 'kpiGoals'), limit(50))
      : query(collection(db, 'kpiGoals'), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(kpiQuery);
    snap.docs.forEach((d) => {
      const data = d.data();
      kpiGoals.push({
        id: d.id,
        title: String(data.title || ''),
        description: String(data.description || ''),
        scope: data.scope === 'company' ? 'company' : 'individual',
        owner: String(data.owner || ''),
        department: data.department as Department,
        targetMetric: String(data.targetMetric || ''),
        deadline: String(data.deadline || ''),
        progress: typeof data.progress === 'number' ? data.progress : 0,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'kpiGoals');
  }

  // 5. LMS Progress
  const lmsProgress: Record<string, { progress: number; certified: boolean; quizScore?: number }> = {};
  try {
    const lmsQuery = query(
      collection(db, 'lmsProgress'),
      where('userId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(lmsQuery);
    snap.docs.forEach((d) => {
      const data = d.data();
      if (typeof data.courseId === 'string') {
        lmsProgress[data.courseId] = {
          progress: typeof data.progress === 'number' ? data.progress : 0,
          certified: Boolean(data.certified),
          quizScore: typeof data.quizScore === 'number' ? data.quizScore : undefined,
        };
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'lmsProgress');
  }

  return { users, attendance, leaveRequests, kpiGoals, lmsProgress };
}

export async function saveAttendanceCheckIn(
  uid: string,
  record: Omit<AttendanceRecord, 'id'>
): Promise<string> {
  const docId = `att_${uid.slice(0, 8)}_${Date.now()}`;
  const path = `attendance/${docId}`;
  try {
    await setDoc(doc(db, 'attendance', docId), {
      userId: uid,
      name: clampStr(record.name, 100),
      department: record.department,
      checkIn: clampStr(record.checkIn, 20),
      checkOut: '—',
      status: record.status,
      date: clampStr(record.date, 40, 'ថ្ងៃនេះ'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveAttendanceCheckOut(
  recordId: string,
  checkOutTime: string
): Promise<void> {
  const path = `attendance/${recordId}`;
  try {
    await updateDoc(doc(db, 'attendance', recordId), {
      checkOut: clampStr(checkOutTime, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createLeaveRequestDoc(
  uid: string,
  req: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>
): Promise<string> {
  const docId = `lv_${uid.slice(0, 8)}_${Date.now()}`;
  const path = `leaveRequests/${docId}`;
  try {
    await setDoc(doc(db, 'leaveRequests', docId), {
      userId: uid,
      staffName: clampStr(req.staffName, 100),
      department: req.department,
      leaveType: req.leaveType,
      startDate: clampStr(req.startDate, 30),
      endDate: clampStr(req.endDate, 30),
      days: Math.max(1, Math.min(365, Math.round(req.days))),
      reason: clampStr(req.reason, 500),
      status: 'កំពុងរង់ចាំអនុម័ត',
      submittedAt: 'អម្បាញ់មិញ',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewLeaveRequestDoc(
  requestId: string,
  decision: 'បានអនុម័ត' | 'បដិសេធ'
): Promise<void> {
  const path = `leaveRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'leaveRequests', requestId), {
      status: decision,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createKpiGoalDoc(
  uid: string,
  goal: Omit<KpiGoal, 'id'>
): Promise<string> {
  const docId = `kpi_${uid.slice(0, 8)}_${Date.now()}`;
  const path = `kpiGoals/${docId}`;
  try {
    await setDoc(doc(db, 'kpiGoals', docId), {
      ownerId: uid,
      title: clampStr(goal.title, 160),
      description: clampStr(goal.description, 500),
      scope: goal.scope,
      owner: clampStr(goal.owner, 100),
      department: goal.department,
      targetMetric: clampStr(goal.targetMetric, 200),
      deadline: clampStr(goal.deadline, 60),
      progress: Math.max(0, Math.min(100, Math.round(goal.progress))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateKpiProgressDoc(
  goalId: string,
  progress: number
): Promise<void> {
  const path = `kpiGoals/${goalId}`;
  try {
    await updateDoc(doc(db, 'kpiGoals', goalId), {
      progress: Math.max(0, Math.min(100, Math.round(progress))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveLmsProgressDoc(
  uid: string,
  course: LmsCourse,
  progress: number,
  certified: boolean,
  quizScore: number
): Promise<void> {
  const docId = `${uid}_${course.id}`;
  const path = `lmsProgress/${docId}`;
  const ref = doc(db, 'lmsProgress', docId);
  const clampedProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const clampedScore = Math.max(0, Math.min(100, Math.round(quizScore)));

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        progress: clampedProgress,
        certified,
        quizScore: clampedScore,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        courseId: course.id,
        courseTitle: clampStr(course.title, 160),
        progress: clampedProgress,
        certified,
        quizScore: clampedScore,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function appendCompletedCourseToUser(
  uid: string,
  completedCourses: string[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      completedCourses: completedCourses.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserAvatarUrl(
  uid: string,
  avatarUrl: string | null
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      avatarUrl: avatarUrl ? avatarUrl.slice(0, 120000) : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface UpdateStaffProfileInput {
  name: string;
  latinName: string;
  role: string;
  department: Department;
  email: string;
  phone: string;
  location: string;
  manager: string;
  contractDate: string;
  status: StaffMember['status'];
  kpiScore: number;
}

export async function updateUserProfileDoc(
  uid: string,
  updates: UpdateStaffProfileInput,
  asAdmin: boolean
): Promise<void> {
  const cleanName = clampStr(updates.name, 100);
  const cleanLatin = clampStr(updates.latinName || cleanName, 100);
  const cleanRole = clampStr(updates.role, 100, 'បុគ្គលិក');
  const cleanLocation = clampStr(updates.location, 120, 'ការិយាល័យកណ្តាល ភ្នំពេញ');
  const cleanPhone = clampStr(updates.phone, 40, '012 000 000');
  const initials = computeInitials(cleanName);

  const profilePatch: Record<string, unknown> = {
    name: cleanName,
    latinName: cleanLatin,
    initials,
    role: cleanRole,
    location: cleanLocation,
    updatedAt: serverTimestamp(),
  };

  if (asAdmin) {
    profilePatch.department = updates.department;
    profilePatch.manager = clampStr(updates.manager, 100, 'ចាន់ ធីតា');
    profilePatch.contractDate = clampStr(updates.contractDate, 60, '២២ ធ្នូ ២០២៦');
    profilePatch.status = updates.status;
    profilePatch.kpiScore = Math.max(0, Math.min(100, Math.round(updates.kpiScore)));
  }

  const privatePatch: Record<string, unknown> = {
    phone: cleanPhone,
    updatedAt: serverTimestamp(),
  };

  if (asAdmin && updates.email.trim()) {
    privatePatch.email = clampStr(updates.email, 160);
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), profilePatch);
  batch.update(doc(db, 'users', uid, 'private', 'info'), privatePatch);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}
