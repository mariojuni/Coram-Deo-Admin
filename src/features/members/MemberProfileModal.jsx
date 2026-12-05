import React, { useState, useEffect } from 'react';
import { 
  X, 
  User, 
  Phone, 
  Mail, 
  HeartHandshake, 
  CreditCard, 
  CheckCircle, 
  ClipboardCheck, 
  Edit, 
  Copy, 
  Check, 
  Globe
} from 'lucide-react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  doc, 
  getDoc, 
  updateDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { logRoleChange } from '../../utils/roleAudit';
import {
  canManageGiving,
  canManageRoles,
  getSystemRoles,
  getAssignableRoles,
} from '../../utils/permissions';
import { 
  getMembershipBadgeInfo
} from './utils/memberStatusUtils';
import GradientButton from '../../components/ui/GradientButton';

const ROLE_DESCRIPTIONS = {
  super_admin: 'Full system-wide administrative control across all churches.',
  church_admin: 'Full management of this church: members, finance, and settings.',
  pastor: 'Pastoral ministry leadership, preaching, and discipleship.',
  secretary: 'Administrative directory maintenance and attendance logs.',
  finance_admin: 'Financial management: giving records, funds, and reports.',
  ministry_leader: 'Oversees specific ministry departments and teams.',
  member: 'Standard church member account.',
};

export default function MemberProfileModal({ isOpen, onClose, member = null, onEdit = null }) {
  const { userProfile, activeChurchId, formatCurrency } = useAuth();
  const CHURCH_ID = activeChurchId || userProfile?.churchId;
  
  const [activeTab, setActiveTab] = useState('profile');
  
  // Giving state
  const [givingHistory, setGivingHistory] = useState([]);
  const [loadingGiving, setLoadingGiving] = useState(false);
  const [userHousehold, setUserHousehold] = useState(null);
  const [showHouseholdGiving, setShowHouseholdGiving] = useState(false);
  const [fundsMap, setFundsMap] = useState({});
  
  // Attendance state
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);

  // Ministries state
  const [memberMinistries, setMemberMinistries] = useState([]);
  const [loadingMinistries, setLoadingMinistries] = useState(false);

  // Discipleship groups state
  const [memberGroups, setMemberGroups] = useState([]);

  // Roles state
  const [newRoles, setNewRoles] = useState([]);
  const [reason, setReason] = useState('');
  const [savingRole, setSavingRole] = useState(false);

  // Copy feedback state
  const [copiedKey, setCopiedKey] = useState(null);

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey(null);
    }, 2000);
  };

  useEffect(() => {
    if (isOpen && member) {
      setActiveTab('profile');
      setNewRoles(getSystemRoles(member));
      setReason('');
      
      const canSeeGiving = canManageGiving(userProfile);
      if (canSeeGiving && member.id) {
        fetchHouseholdAndGiving(member);
        
        // Fetch funds map
        const fetchFunds = async () => {
          try {
            const q = query(collection(db, 'givingFunds'), where('churchId', '==', CHURCH_ID));
            const snap = await getDocs(q);
            const map = {};
            snap.forEach(d => {
              map[d.id] = d.data().name;
            });
            setFundsMap(map);
          } catch (e) {
            console.error("Error fetching funds:", e);
          }
        };
        fetchFunds();
      }
      if (member.id) {
        fetchAttendanceHistory(member.id);
        fetchMinistries(member.id);
        fetchDiscipleshipGroups(member.id);
      }
    }
  }, [isOpen, member, userProfile]);

  const fetchHouseholdAndGiving = async (currentMember) => {
    setLoadingGiving(true);
    const churchId = CHURCH_ID || userProfile?.churchId;
    try {
      const hq = query(
        collection(db, 'households'),
        where('churchId', '==', churchId),
        where('memberIds', 'array-contains', currentMember.id)
      );
      const hSnap = await getDocs(hq);
      let household = null;
      if (!hSnap.empty) {
        household = { id: hSnap.docs[0].id, ...hSnap.docs[0].data() };
        setUserHousehold(household);
        setShowHouseholdGiving(true);
      } else {
        setUserHousehold(null);
        setShowHouseholdGiving(false);
      }

      await fetchGivingHistory(currentMember, household, household ? true : false);
    } catch (e) {
      console.error(e);
      setLoadingGiving(false);
    }
  };

  const fetchGivingHistory = async (currentMember, household, showHousehold) => {
    setLoadingGiving(true);
    const churchId = CHURCH_ID || userProfile?.churchId;
    try {
      let q;
      if (showHousehold && household && household.memberIds?.length > 0) {
        const ids = household.memberIds.slice(0, 10);
        q = query(
          collection(db, 'givingRecords'), 
          where('churchId', '==', churchId),
          where('userId', 'in', ids)
        );
      } else {
        q = query(
          collection(db, 'givingRecords'), 
          where('churchId', '==', churchId),
          where('userId', '==', currentMember.id)
        );
      }
      
      const snap = await getDocs(q);
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      docs.sort((a, b) => new Date(b.date) - new Date(a.date));
      setGivingHistory(docs);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingGiving(false);
    }
  };

  useEffect(() => {
    if (isOpen && member && canManageGiving(userProfile)) {
      if (userHousehold !== undefined) {
        fetchGivingHistory(member, userHousehold, showHouseholdGiving);
      }
    }
  }, [showHouseholdGiving]);

  const fetchMinistries = async (memberId) => {
    setLoadingMinistries(true);
    const churchId = CHURCH_ID || userProfile?.churchId;
    try {
      const [minSnap, mmByMemberSnap, mmByUserSnap] = await Promise.all([
        getDocs(query(collection(db, 'ministries'), where('churchId', '==', churchId))),
        getDocs(query(collection(db, 'ministryMembers'), where('memberId', '==', memberId))),
        getDocs(query(collection(db, 'ministryMembers'), where('userId', '==', memberId))),
      ]);

      const ministryMap = new Map();
      minSnap.docs.forEach(d => ministryMap.set(d.id, { id: d.id, ...d.data() }));

      const joinedMinistryIds = new Set();
      [...mmByMemberSnap.docs, ...mmByUserSnap.docs].forEach(d => {
        const data = d.data();
        const s = (data.status || '').toString().trim().toLowerCase();
        if ((!s || s === 'active') && data.ministryId) {
          joinedMinistryIds.add(data.ministryId);
        }
      });

      const memberMinistriesList = Array.from(joinedMinistryIds)
        .map(mId => ministryMap.get(mId))
        .filter(Boolean);
      
      setMemberMinistries(memberMinistriesList);
    } catch (e) {
      console.error("Error fetching ministries:", e);
    } finally {
      setLoadingMinistries(false);
    }
  };

  const fetchDiscipleshipGroups = async (memberId) => {
    const churchId = CHURCH_ID || userProfile?.churchId;
    try {
      const q = query(
        collection(db, 'discipleshipGroups'),
        where('churchId', '==', churchId)
      );
      const snap = await getDocs(q);
      const allGroups = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const userGroups = allGroups.filter(g =>
        (g.leaderMemberIds && g.leaderMemberIds.includes(memberId)) ||
        (g.memberIds && g.memberIds.includes(memberId))
      );
      setMemberGroups(userGroups);
    } catch (e) {
      console.error("Error fetching discipleship groups:", e);
    }
  };

  const fetchAttendanceHistory = async (memberId) => {
    setLoadingAttendance(true);
    try {
      const allSessions = [];
      
      try {
        const sessionsQuery = query(collection(db, 'attendance_sessions'));
        const sessionsSnap = await getDocs(sessionsQuery);
        sessionsSnap.docs.forEach(d => allSessions.push({ id: d.id, collectionName: 'attendance_sessions', data: d.data() }));
      } catch (e) { console.warn(e); }

      try {
        const sessionQuerySingular = query(collection(db, 'attendance_session'));
        const sessionSnapSingular = await getDocs(sessionQuerySingular);
        sessionSnapSingular.docs.forEach(d => allSessions.push({ id: d.id, collectionName: 'attendance_session', data: d.data() }));
      } catch (e) { console.warn(e); }
      
      const recordPromises = allSessions.map(async (sessionDoc) => {
        const eventId = sessionDoc.id;
        const sData = sessionDoc.data || {};
        const recordRef = doc(db, sessionDoc.collectionName, eventId, 'records', memberId);
        const recordSnap = await getDoc(recordRef);
        if (recordSnap.exists()) {
          const rData = recordSnap.data();
          const sessionDate = sData.date || sData.eventDate || sData.startDateTime || rData.eventDate || '';
          const eventTitle = rData.eventTitle || sData.eventTitle || sData.eventName || 'Unknown Event';
          return { id: recordSnap.id, eventId, ...rData, sessionDate, eventTitle };
        }
        return null;
      });

      const results = await Promise.all(recordPromises);
      const validRecords = results.filter(r => r !== null);

      const toSortableTime = (val) => {
        if (!val) return 0;
        if (typeof val?.toDate === 'function') return val.toDate().getTime();
        if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
          const [y, m, d] = val.split('-').map(Number);
          return new Date(y, m - 1, d).getTime();
        }
        const t = new Date(val).getTime();
        return Number.isNaN(t) ? 0 : t;
      };
      
      validRecords.sort((a, b) => {
        const dateA = toSortableTime(a.sessionDate || a.eventDate || a.checkedInAt || a.timestamp);
        const dateB = toSortableTime(b.sessionDate || b.eventDate || b.checkedInAt || b.timestamp);
        return dateB - dateA;
      });
      
      setAttendanceHistory(validRecords);
    } catch (e) {
      console.error("Error fetching attendance:", e);
    } finally {
      setLoadingAttendance(false);
    }
  };

  if (!isOpen || !member) return null;

  const canSeeGiving = canManageGiving(userProfile);
  const myCanManageRoles = canManageRoles(userProfile);
  const availableRoles = getAssignableRoles(userProfile);

  const toggleRole = (role) => {
    setNewRoles(prev =>
      prev.includes(role)
        ? prev.filter(r => r !== role)
        : [...prev, role]
    );
  };

  const calculateAge = (dateVal) => {
    const birthday = dateVal || member?.birthDate || member?.birthday;
    if (!birthday) return 'N/A';
    const birth = new Date(birthday);
    if (isNaN(birth.getTime())) return 'N/A';
    const ageDifMs = Date.now() - birth.getTime();
    const ageDate = new Date(ageDifMs);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
  };

  const handleSaveRole = async () => {
    if (member.id === userProfile?.uid) {
      alert("You cannot change your own role.");
      return;
    }
    if (newRoles.length === 0) {
      alert("A user must have at least one role.");
      return;
    }
    setSavingRole(true);
    try {
      const previousRoles = getSystemRoles(member);
      const primaryRole = newRoles[0];

      const userRef = doc(db, 'users', member.id);
      await updateDoc(userRef, {
        churchId: member.churchId || CHURCH_ID,
        systemRoles: newRoles,
        primaryRole,
        role: primaryRole,
        roleUpdatedBy: userProfile.uid,
        roleUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      await logRoleChange(
        member.churchId || CHURCH_ID,
        member.id,
        previousRoles,
        newRoles,
        userProfile.uid,
        reason
      );

      member.systemRoles = newRoles;
      member.primaryRole = primaryRole;
      member.role = primaryRole;
      alert("Roles updated successfully.");
      setReason('');
    } catch (e) {
      console.error(e);
      alert("Failed to update roles. Please ensure you have permissions.");
    } finally {
      setSavingRole(false);
    }
  };

  const memberName = member.displayName || member.name || 'Member';
  const badgeInfo = getMembershipBadgeInfo(member);
  const memberInitials = (memberName || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0])
    .join('')
    .toUpperCase();

  const totalGivingAmount = givingHistory.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm overflow-y-auto animate-fadeIn">
      <div className="glass-light-card rounded-2xl border border-white/95 w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col my-4 sm:my-6 max-h-[90vh]">
        
        {/* ── Soft Glass Header ── */}
        <div className="bg-white/80 backdrop-blur-md relative px-6 py-5 sm:px-8 sm:py-6 border-b border-slate-100 shrink-0">
          {/* Header Action Buttons */}
          <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
            {onEdit && (
              <button 
                type="button"
                onClick={() => onEdit(member)} 
                className="px-3.5 py-1.5 bg-[#162533] hover:bg-[#1E2E3D] text-white rounded-full text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
                title="Edit member"
              >
                <Edit size={12} />
                <span>Edit</span>
              </button>
            )}
            <button 
              type="button"
              onClick={onClose} 
              className="p-2 bg-white/80 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 border border-slate-100 shadow-sm transition-colors"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
          
          {/* Avatar and Identity */}
          <div className="flex items-center gap-4 sm:gap-5 pr-24">
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-gradient-coram flex items-center justify-center text-2xl font-black text-white shadow-md shrink-0 overflow-hidden ring-2 ring-white/60">
              {member.photoUrl || member.avatarUrl || member.profilePictureUrl ? (
                <img 
                  src={member.photoUrl || member.avatarUrl || member.profilePictureUrl} 
                  alt={memberName} 
                  className="w-full h-full object-cover" 
                />
              ) : (
                memberInitials
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${badgeInfo.className}`}>
                  {badgeInfo.label}
                </span>
                {member.isAbroad && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    <Globe size={11} /> Abroad
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight truncate">
                {memberName}
              </h1>

              <div className="flex flex-wrap items-center text-xs text-slate-500 mt-1 gap-x-4 gap-y-1 font-medium">
                {member.email && (
                  <span className="flex items-center gap-1 text-slate-600">
                    <Mail size={13} className="text-[#2C4A60] shrink-0" />
                    <span className="truncate max-w-[200px] sm:max-w-none">{member.email}</span>
                    <button 
                      type="button"
                      onClick={() => handleCopy(member.email, 'email')}
                      className="p-0.5 hover:text-slate-900 text-slate-400 transition-colors"
                      title="Copy email"
                    >
                      {copiedKey === 'email' ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                    </button>
                  </span>
                )}
                {(member.phoneNumber || member.phone) && (
                  <span className="flex items-center gap-1 text-slate-600">
                    <Phone size={13} className="text-[#2C4A60] shrink-0" />
                    <span>{member.phoneNumber || member.phone}</span>
                    <button 
                      type="button"
                      onClick={() => handleCopy(member.phoneNumber || member.phone, 'phone')}
                      className="p-0.5 hover:text-slate-900 text-slate-400 transition-colors"
                      title="Copy phone"
                    >
                      {copiedKey === 'phone' ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                    </button>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── Compact Tab Navigation ── */}
        <div className="px-6 sm:px-8 border-b border-slate-100 flex space-x-6 overflow-x-auto text-xs sm:text-sm font-bold bg-white/70 backdrop-blur-sm shrink-0">
          <button 
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`py-3.5 transition-colors border-b-2 whitespace-nowrap ${
              activeTab === 'profile' 
                ? 'border-[#2C4A60] text-[#2C4A60]' 
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            Profile Details
          </button>
          <button 
            type="button"
            onClick={() => setActiveTab('ministry')}
            className={`py-3.5 transition-colors border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'ministry' 
                ? 'border-[#2C4A60] text-[#2C4A60]' 
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            <span>Ministry & Discipleship</span>
            {(memberMinistries.length + memberGroups.length) > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeTab === 'ministry' ? 'bg-[#EBF2F7] text-[#2C4A60]' : 'bg-gray-100 text-gray-500'
              }`}>
                {memberMinistries.length + memberGroups.length}
              </span>
            )}
          </button>
          <button 
            type="button"
            onClick={() => setActiveTab('attendance')}
            className={`py-3.5 transition-colors border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'attendance' 
                ? 'border-[#2C4A60] text-[#2C4A60]' 
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            <span>Attendance</span>
            {attendanceHistory.length > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                activeTab === 'attendance' ? 'bg-[#EBF2F7] text-[#2C4A60]' : 'bg-gray-100 text-gray-500'
              }`}>
                {attendanceHistory.length}
              </span>
            )}
          </button>
          {canSeeGiving && (
            <button 
              type="button"
              onClick={() => setActiveTab('giving')}
              className={`py-3.5 transition-colors border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'giving' 
                  ? 'border-[#2C4A60] text-[#2C4A60]' 
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              <span>Giving History</span>
              {givingHistory.length > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  activeTab === 'giving' ? 'bg-[#EBF2F7] text-[#2C4A60]' : 'bg-gray-100 text-gray-500'
                }`}>
                  {givingHistory.length}
                </span>
              )}
            </button>
          )}
          {myCanManageRoles && (
            <button 
              type="button"
              onClick={() => setActiveTab('access')}
              className={`py-3.5 transition-colors border-b-2 whitespace-nowrap ${
                activeTab === 'access' 
                  ? 'border-[#2C4A60] text-[#2C4A60]' 
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              Access & Role
            </button>
          )}
        </div>

        {/* ── Content Area ── */}
        <div className="p-6 sm:p-7 flex-1 overflow-y-auto bg-slate-50/40">
          
          {/* TAB 1: Profile Details (Compact 2-Column Grid) */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Left Column */}
              <div className="space-y-5">
                <div className="glass-light-card p-5 rounded-2xl shadow-sm border border-white/95">
                  <h3 className="text-xs font-bold text-[#2C4A60] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <User size={15} /> Demographics
                  </h3>
                  <dl className="space-y-2.5 text-xs sm:text-sm">
                    <div className="grid grid-cols-3 py-0.5">
                      <dt className="text-slate-500 font-medium">Gender</dt>
                      <dd className="col-span-2 font-bold text-slate-900">{member.gender || 'Not specified'}</dd>
                    </div>
                    <div className="grid grid-cols-3 py-0.5">
                      <dt className="text-slate-500 font-medium">Birth Date</dt>
                      <dd className="col-span-2 font-bold text-slate-900">{member.birthDate || member.birthday || 'Not specified'}</dd>
                    </div>
                    <div className="grid grid-cols-3 py-0.5">
                      <dt className="text-slate-500 font-medium">Age</dt>
                      <dd className="col-span-2 font-bold text-slate-900">{calculateAge(member.birthDate || member.birthday)}</dd>
                    </div>
                    <div className="grid grid-cols-3 py-0.5">
                      <dt className="text-slate-500 font-medium">Address</dt>
                      <dd className="col-span-2 font-bold text-slate-900">{member.address || 'Not specified'}</dd>
                    </div>
                    <div className="grid grid-cols-3 py-0.5">
                      <dt className="text-slate-500 font-medium">Location</dt>
                      <dd className="col-span-2 font-bold text-slate-900">
                        {member.isAbroad ? (
                          <span className="text-blue-700 font-bold">Abroad (Overseas)</span>
                        ) : (
                          <span className="text-emerald-700 font-bold">Local</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="glass-light-card p-5 rounded-2xl shadow-sm border border-white/95">
                  <h3 className="text-xs font-bold text-[#2C4A60] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Phone size={15} /> Emergency Contact
                  </h3>
                  {member.emergencyContact ? (
                    <p className="text-sm font-bold text-slate-900">{member.emergencyContact}</p>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No emergency contact provided.</p>
                  )}
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-5">
                <div className="glass-light-card p-5 rounded-2xl shadow-sm border border-white/95">
                  <h3 className="text-xs font-bold text-[#2C4A60] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <CheckCircle size={15} /> Church Status
                  </h3>
                  <dl className="space-y-2.5 text-xs sm:text-sm">
                    <div className="grid grid-cols-3 py-0.5 items-center">
                      <dt className="text-slate-500 font-medium">Status</dt>
                      <dd className="col-span-2">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${badgeInfo.className}`}>
                          {badgeInfo.label}
                        </span>
                      </dd>
                    </div>

                    <div className="grid grid-cols-3 py-0.5 items-center">
                      <dt className="text-slate-500 font-medium">Role(s)</dt>
                      <dd className="col-span-2">
                        <div className="flex flex-wrap gap-1">
                          {getSystemRoles(member).map(r => (
                            <span key={r} className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-[#EBF2F7] text-[#2C4A60] border border-[#D5E3EC] capitalize">
                              {r.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      </dd>
                    </div>

                    <div className="grid grid-cols-3 py-0.5 items-baseline">
                      <dt className="text-slate-500 font-medium">Baptism</dt>
                      <dd className="col-span-2 text-xs sm:text-sm font-medium text-slate-900">
                        {member?.baptismStatus === 'Baptized' ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              Baptized
                            </span>
                            {member.baptismDate && (
                              <span className="text-xs text-slate-500 font-semibold">
                                {new Date(member.baptismDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                              </span>
                            )}
                          </div>
                        ) : member?.baptismStatus === 'To Be Baptized' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            To Be Baptized
                          </span>
                        ) : (
                          <span className="text-slate-500 text-xs font-medium">
                            {member?.baptismStatus || 'Not Baptized'}
                          </span>
                        )}
                      </dd>
                    </div>

                    <div className="grid grid-cols-3 py-0.5">
                      <dt className="text-slate-500 font-medium">Joined</dt>
                      <dd className="col-span-2 font-bold text-slate-900">
                        {member.createdAt?.toDate 
                          ? member.createdAt.toDate().toLocaleDateString() 
                          : member.createdAt 
                            ? new Date(member.createdAt).toLocaleDateString() 
                            : 'N/A'}
                      </dd>
                    </div>

                    {userHousehold && (
                      <div className="grid grid-cols-3 py-0.5">
                        <dt className="text-slate-500 font-medium">Household</dt>
                        <dd className="col-span-2 font-bold text-slate-900">
                          {userHousehold.name}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="glass-light-card p-5 rounded-2xl shadow-sm border border-white/95">
                  <h3 className="text-xs font-bold text-[#2C4A60] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <HeartHandshake size={15} /> Pastoral & Admin Notes
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {member.notes || <span className="text-slate-400 italic">No notes available.</span>}
                  </p>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: Ministry & Discipleship */}
          {activeTab === 'ministry' && (
            <div className="glass-light-card p-6 sm:p-7 rounded-2xl border border-white/95 shadow-sm space-y-6">
              <div className="text-center space-y-1.5 max-w-md mx-auto">
                <div className="w-12 h-12 bg-[#EBF2F7] text-[#2C4A60] rounded-2xl flex items-center justify-center mx-auto mb-2 shadow-2xs border border-[#D5E3EC]/70">
                  <HeartHandshake size={24} />
                </div>
                <h2 className="text-base font-bold text-slate-900">Family Group & Ministries</h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  {memberName} is part of the <strong className="text-slate-900">{member.familyGroup || 'General Fellowship'}</strong> family group.
                </p>
              </div>

              {/* Ministry Assignments */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Assigned Ministries ({memberMinistries.length})
                </h4>
                {loadingMinistries ? (
                  <div className="p-6 text-center text-xs text-slate-500">Loading ministries...</div>
                ) : memberMinistries.length === 0 ? (
                  <div className="p-5 bg-slate-50/70 rounded-xl border border-slate-200/60 text-center">
                    <p className="text-xs text-slate-500 italic">No ministry assignments found for this member.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {memberMinistries.map(ministry => (
                      <div key={ministry.id} className="p-3.5 border border-slate-200/60 rounded-xl bg-white/60 hover:bg-white/90 transition-colors flex items-center space-x-3">
                        <div className="w-9 h-9 bg-[#EBF2F7] text-[#2C4A60] rounded-xl flex items-center justify-center shrink-0 border border-[#D5E3EC]/70">
                          <HeartHandshake size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-sm text-slate-900 truncate">{ministry.name}</h4>
                          <p className="text-xs text-slate-500 truncate">{ministry.roles?.length || 0} Roles Available</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Small / Discipleship Groups (if any) */}
              {memberGroups.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Discipleship Groups ({memberGroups.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {memberGroups.map(group => {
                      const isLeader = group.leaderMemberIds && group.leaderMemberIds.includes(member.id);
                      return (
                        <div key={group.id} className="p-3.5 border border-slate-200/60 rounded-xl bg-white/60 hover:bg-white/90 transition-colors flex items-center justify-between">
                          <div>
                            <h4 className="font-bold text-sm text-slate-900">{group.name}</h4>
                            <p className="text-xs text-slate-500">{group.meetingDay || 'Weekly'} • {group.meetingTime || 'TBD'}</p>
                          </div>
                          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                            isLeader 
                              ? 'bg-amber-50 text-amber-800 border-amber-200' 
                              : 'bg-purple-50 text-purple-800 border-purple-200'
                          }`}>
                            {isLeader ? 'Leader' : 'Member'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Attendance History */}
          {activeTab === 'attendance' && (
            <div className="glass-light-card rounded-2xl border border-white/95 shadow-sm overflow-hidden">
              <div className="p-4 px-6 border-b border-slate-100 flex justify-between items-center bg-white/60">
                <h3 className="text-xs font-bold text-[#2C4A60] uppercase tracking-wider flex items-center gap-1.5">
                  <ClipboardCheck size={15} /> Attendance Records
                </h3>
                <span className="text-xs text-slate-500 font-semibold">
                  {attendanceHistory.length} Total Sessions
                </span>
              </div>
              
              {loadingAttendance ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading records...</div>
              ) : attendanceHistory.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No attendance records found for {memberName}.</div>
              ) : (
                <div className="overflow-x-auto max-h-[50vh]">
                  <table className="w-full text-left">
                    <thead className="sticky top-0 bg-slate-50/90 backdrop-blur-xs">
                      <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        <th className="px-6 py-3">Event</th>
                        <th className="px-6 py-3">Date</th>
                        <th className="px-6 py-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/70 text-xs sm:text-sm">
                      {attendanceHistory.map(record => {
                        const rawDate = record.sessionDate || record.eventDate || record.checkedInAt || record.timestamp;
                        let formattedDate = '';
                        if (rawDate) {
                          if (typeof rawDate?.toDate === 'function') {
                            formattedDate = rawDate.toDate().toLocaleDateString();
                          } else if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
                            const [y, m, d] = rawDate.split('-').map(Number);
                            formattedDate = new Date(y, m - 1, d).toLocaleDateString();
                          } else {
                            const parsed = new Date(rawDate);
                            formattedDate = Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString();
                          }
                        }
                        return (
                        <tr key={`${record.eventId}_${record.id}`} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-6 py-3.5 font-medium text-slate-900">{record.eventTitle || 'Unknown Event'}</td>
                          <td className="px-6 py-3.5 text-slate-600">
                            {formattedDate}
                          </td>
                          <td className="px-6 py-3.5 text-right font-medium">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${
                              record.status === 'Present' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 
                              record.status === 'Absent' ? 'bg-red-50 text-red-700 border border-red-200' :
                              record.status === 'Late' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                              'bg-purple-50 text-purple-700 border border-purple-200'
                            }`}>
                              {record.status}
                            </span>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Giving History */}
          {activeTab === 'giving' && canSeeGiving && (
            <div className="space-y-4">
              {userHousehold && (
                <div className="bg-[#EBF2F7]/70 border border-[#D5E3EC] rounded-xl p-3.5 text-xs">
                  <p className="text-slate-800 mb-2">
                    <strong className="text-slate-900">Note:</strong> {memberName} belongs to the <strong className="text-slate-900">{userHousehold.name}</strong>. Showing combined household giving.
                  </p>
                  <div className="flex items-center space-x-6">
                    <label className="flex items-center font-medium text-slate-700 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={showHouseholdGiving} 
                        onChange={() => setShowHouseholdGiving(true)} 
                        className="mr-2 accent-[#2C4A60] rounded"
                      />
                      Show Household Giving
                    </label>
                    <label className="flex items-center font-medium text-slate-700 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={!showHouseholdGiving} 
                        onChange={() => setShowHouseholdGiving(false)} 
                        className="mr-2 accent-[#2C4A60] rounded"
                      />
                      Show Only Individual Giving
                    </label>
                  </div>
                </div>
              )}
              
              <div className="glass-light-card rounded-2xl border border-white/95 shadow-sm overflow-hidden">
                <div className="p-4 px-6 border-b border-slate-100 flex justify-between items-center bg-white/60">
                  <h3 className="text-xs font-bold text-[#2C4A60] uppercase tracking-wider flex items-center gap-1.5">
                    <CreditCard size={15} /> Giving Records
                  </h3>
                  <div className="text-xs sm:text-sm font-bold text-slate-900">
                    Total: <strong className="text-emerald-700">{formatCurrency(totalGivingAmount)}</strong>
                  </div>
                </div>
                
                {loadingGiving ? (
                  <div className="p-8 text-center text-xs text-slate-500">Loading records...</div>
                ) : givingHistory.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">No giving records found under "{memberName}".</div>
                ) : (
                  <div className="overflow-x-auto max-h-[50vh]">
                    <table className="w-full text-left">
                      <thead className="sticky top-0 bg-slate-50/90 backdrop-blur-xs">
                        <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          <th className="px-6 py-3">Date</th>
                          <th className="px-6 py-3">Fund</th>
                          <th className="px-6 py-3">Method</th>
                          <th className="px-6 py-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100/70 text-xs sm:text-sm">
                        {givingHistory.map(record => (
                          <tr key={record.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="px-6 py-3.5 text-slate-600">{new Date(record.date).toLocaleDateString()}</td>
                            <td className="px-6 py-3.5 font-medium text-slate-900">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EBF2F7] text-[#2C4A60] border border-[#D5E3EC]/70">
                                {fundsMap[record.fundId] || record.fundType || 'Unknown'}
                              </span>
                            </td>
                            <td className="px-6 py-3.5 text-slate-600">{record.method}</td>
                            <td className="px-6 py-3.5 font-bold text-emerald-700 text-right">
                              {formatCurrency(record.amount || 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: Access & Role */}
          {activeTab === 'access' && (
            <div className="glass-light-card p-6 sm:p-7 rounded-2xl border border-white/95 shadow-sm max-w-2xl mx-auto space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">System Access & Security</h2>
                <p className="text-xs text-slate-500 mt-0.5">Manage what this user can access in the admin portal.</p>
              </div>

              {myCanManageRoles ? (
                <div className="space-y-5">
                  <div className="bg-amber-50/80 text-amber-900 p-3.5 rounded-xl text-xs flex items-start border border-amber-200/80 leading-relaxed">
                    <p>
                      Users can hold multiple roles. The <strong className="text-amber-950">first selected role</strong> becomes their primary display role.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      System Roles <span className="text-slate-400 font-normal lowercase">(select one or more)</span>
                    </label>
                    <div className="space-y-2">
                      {availableRoles.map(role => {
                        const isChecked = newRoles.includes(role);
                        const isFirst = newRoles[0] === role;
                        const desc = ROLE_DESCRIPTIONS[role] || '';

                        return (
                          <label
                            key={role}
                            className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-[#2C4A60]/5 border-[#2C4A60]/40 shadow-2xs'
                                : 'bg-white/80 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleRole(role)}
                              disabled={member.id === userProfile?.uid}
                              className="w-4 h-4 mt-0.5 rounded accent-[#2C4A60]"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900 capitalize">
                                  {role.replace(/_/g, ' ')}
                                </span>
                                {isFirst && isChecked && (
                                  <span className="text-[10px] font-bold text-[#2C4A60] bg-[#EBF2F7] px-2 py-0.5 rounded-full border border-[#D5E3EC]">
                                    PRIMARY
                                  </span>
                                )}
                              </div>
                              {desc && (
                                <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                    {member.id === userProfile?.uid && (
                      <p className="text-xs text-red-500 mt-1.5 font-medium">You cannot change your own role.</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Reason for Change (Optional)
                    </label>
                    <textarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Why are these roles being changed?"
                      rows="2"
                      className="w-full px-3.5 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#2C4A60]/20 focus:border-[#2C4A60] text-xs sm:text-sm resize-none text-slate-900 placeholder:text-slate-400"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <p className="text-xs text-slate-500">
                      Primary role: <strong className="text-slate-900">{newRoles[0]?.replace(/_/g, ' ') || 'None'}</strong>
                    </p>
                    <GradientButton
                      onClick={handleSaveRole}
                      disabled={savingRole || newRoles.length === 0 || member.id === userProfile?.uid}
                      loading={savingRole}
                      size="sm"
                    >
                      Update Roles
                    </GradientButton>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6">
                  <div className="flex flex-wrap gap-2 justify-center mb-3">
                    {getSystemRoles(member).map(r => (
                      <span key={r} className="inline-flex items-center px-3 py-1 rounded-full bg-[#EBF2F7] text-[#2C4A60] capitalize font-bold text-xs border border-[#D5E3EC]">
                        {r.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500">You do not have permission to change system roles.</p>
                </div>
              )}
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
