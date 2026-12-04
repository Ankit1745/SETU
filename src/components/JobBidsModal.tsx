import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApiService } from '../services/api';
import { JobPostItem } from '../data/mockData';
import { Language } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../hooks/useResponsive';
import { pushBackHandler } from '../utils/webBackHandler';
import { pickImageFromGallery } from '../utils/mediaPicker';
import { showAppAlert, showAppToast } from '../utils/appAlert';

interface JobBidsModalProps {
  visible: boolean;
  onClose: () => void;
  currentLocation: string;
  currentUser?: any;
  language?: Language;
  onJobAwarded?: () => void;
  onRequestLogin?: () => void;
}

const JOB_TRADE_PRESETS = [
  { id: 'mason', hi: 'मकान / चिनाई / सिविल', en: 'Mason & Civil' },
  { id: 'carpenter', hi: 'फर्नीचर / कारपेंटर', en: 'Carpenter' },
  { id: 'electrician', hi: 'इलेक्ट्रिकल / वायरिंग', en: 'Electrical' },
  { id: 'plumber', hi: 'प्लंबिंग / टंकी', en: 'Plumbing' },
  { id: 'painter', hi: 'पेंटिंग / पुट्टी', en: 'Painting' },
  { id: 'tiling', hi: 'टाइल्स / मार्बल', en: 'Tiles & Stone' },
  { id: 'all', hi: 'पूर्ण प्रोजेक्ट (A-to-Z)', en: 'Turnkey A-to-Z' },
];

export const JobBidsModal: React.FC<JobBidsModalProps> = ({
  visible,
  onClose,
  currentLocation,
  currentUser,
  language = 'hi',
  onJobAwarded,
  onRequestLogin,
}) => {
  const { getModalStyles } = useResponsive();
  const { overlayStyle, containerStyle } = getModalStyles({ maxWidth: 820 });

  const [tab, setTab] = useState<'MY_POSTS' | 'CREATE'>('MY_POSTS');
  const [jobs, setJobs] = useState<JobPostItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create Job Post form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('mason');
  const [budget, setBudget] = useState('');
  const [schedulePreference, setSchedulePreference] = useState('');
  const [measurements, setMeasurements] = useState('');
  const [materialNeeds, setMaterialNeeds] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [questionDrafts, setQuestionDrafts] = useState<Record<string, string>>({});

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      return pushBackHandler('job_bids', () => {
        onCloseRef.current();
        return true;
      }, 'post_job');
    }
  }, [visible]);

  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;

  const loadJobs = async () => {
    setLoading(true);
    try {
      const res = await ApiService.getJobs({ mine: Boolean(ApiService.getAuthToken()) });
      if (res?.success && Array.isArray(res.data)) {
        setJobs(res.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let alive = true;
    if (visible) {
      ApiService.getJobs({ mine: Boolean(ApiService.getAuthToken()) }).then((res) => {
        if (alive && res?.success && Array.isArray(res.data)) {
          setJobs(res.data);
        }
      }).catch(() => {});
    }
    return () => { alive = false; };
  }, [visible]);

  const handleAddPhoto = async () => {
    const picked = await pickImageFromGallery();
    if (!picked) return;
    if (!ApiService.getAuthToken()) {
      showAppAlert('लॉगिन आवश्यक', 'फोटो अपलोड करने के लिए कृपया लॉगिन करें।');
      return;
    }
    const up = await ApiService.uploadFile(picked.base64 || picked.uri, picked.name, 'booking', true, 'job_post');
    if (up?.success && up.fullUrl) {
      setPhotos((prev) => [...prev, up.fullUrl]);
    } else {
      showAppAlert('अपलोड त्रुटि', up?.error || 'फोटो अपलोड नहीं हो सकी।');
    }
  };

  const handleCreateJob = async () => {
    if (!ApiService.getAuthToken()) {
      showAppAlert(tr('🔒 लॉगिन आवश्यक', 'Login Required', 'Login Required'), tr('खुला कार्य पोस्ट करने के लिए कृपया लॉगिन करें।', 'Please login to post an open job for contractor bids.', 'Job post karne ke liye login karein.'), [
        { text: tr('लॉगिन करें', 'Login', 'Login'), onPress: () => { onClose(); onRequestLogin?.(); } },
        { text: tr('बंद करें', 'Close', 'Close'), style: 'cancel' },
      ]);
      return;
    }
    if (!title.trim() && !description.trim()) {
      showAppAlert(tr('विवरण आवश्यक', 'Details Required', 'Details Required'), tr('कृपया काम का शीर्षक या विवरण दर्ज करें।', 'Please provide job title or scope details.', 'Title ya description bhar dein.'));
      return;
    }
    setSubmitting(true);
    try {
      const cityPart = String(currentLocation || 'भोपाल').split(',')[0];
      const res = await ApiService.createJobPost({
        title: title.trim(),
        category,
        city: cityPart,
        locality: currentLocation,
        budget: budget.trim() ? Number(budget.replace(/[^0-9]/g, '')) : null,
        schedulePreference: schedulePreference.trim(),
        measurements: measurements.trim(),
        materialNeeds: materialNeeds.trim(),
        description: description.trim(),
        photos,
      });
      if (res?.success && res.job) {
        setJobs((prev) => [res.job, ...prev]);
        setTitle('');
        setBudget('');
        setSchedulePreference('');
        setMeasurements('');
        setMaterialNeeds('');
        setDescription('');
        setPhotos([]);
        setTab('MY_POSTS');
        showAppToast(tr('📢 कार्य पोस्ट हुआ!', 'Job Posted!', 'Job Posted!'), tr('नजदीकी कारीगर अब इस पर कोटेशन व बोली भेज सकेंगे।', 'Verified pros can now submit bids on your job.', 'Pros ab bids bhej sakenge.'), 'success');
      } else {
        showAppAlert('त्रुटि', res?.error || 'कार्य पोस्ट नहीं हो सका।');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleBidAction = async (
    jobId: string,
    bidId: string,
    action: 'ASK_QUESTION' | 'SHORTLIST' | 'REJECT' | 'ACCEPT'
  ) => {
    const qText = questionDrafts[bidId]?.trim() || '';
    if (action === 'ASK_QUESTION' && !qText) {
      showAppAlert(tr('सवाल लिखें', 'Enter Question', 'Enter Question'), tr('कृपया पहले प्रश्न लिखें।', 'Please type a question first.', 'Pehle sawal likhein.'));
      return;
    }
    const res = await ApiService.actOnJobBid(jobId, bidId, action, qText);
    if (res?.success) {
      if (action === 'ASK_QUESTION') {
        setQuestionDrafts((prev) => ({ ...prev, [bidId]: '' }));
      }
      await loadJobs();
      if (action === 'ACCEPT') {
        onJobAwarded?.();
        showAppAlert(
          tr('✅ बोली स्वीकृत व बुकिंग बनी!', '✅ Bid Awarded & Booking Created', '✅ Bid Awarded!'),
          tr('आपकी चुनी गई बोली पक्की बुकिंग में बदल गई है। आप इसे "मेरी बुकिंग" में देख सकते हैं।', 'The winning bid is now an accepted booking in My Bookings.', 'Booking My Bookings me save ho gayi hai.')
        );
      } else {
        showAppToast('अपडेट हुआ', `Bid action: ${action}`, 'info');
      }
    } else {
      showAppAlert('विफल', res?.error || 'कार्रवाई पूरी नहीं हो सकी।');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.overlay, overlayStyle]}
        onPress={(e) => {
          if (Platform.OS !== 'web' || e.target === e.currentTarget) onClose();
        }}
      >
        <View style={[styles.card, containerStyle]}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {tr('📢 मल्टी-बिड जॉब पोस्ट व कोटेशन तुलना', '📢 Open Job Posts & Multi-Bid Comparison', '📢 Open Jobs & Contractor Bids')}
              </Text>
              <Text style={styles.subtitle}>
                {tr('अपना काम डालें — कई कारीगरों की दरें, अवधि और शर्तें एक साथ देखें', 'Post once, receive structured bids, ask questions, shortlist & award', '1 post dalein aur kayi contractors ke rates compare karein')}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <Ionicons name="close" size={22} color="#1E293B" />
            </TouchableOpacity>
          </View>

          <View style={styles.tabs}>
            <TouchableOpacity
              style={[styles.tabBtn, tab === 'MY_POSTS' && styles.tabBtnActive]}
              onPress={() => setTab('MY_POSTS')}
            >
              <Text style={[styles.tabText, tab === 'MY_POSTS' && styles.tabTextActive]}>
                {tr(`मेरे पोस्ट व बोलियाँ (${jobs.length})`, `Posted Jobs & Bids (${jobs.length})`, `Mere Posts (${jobs.length})`)}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, tab === 'CREATE' && styles.tabBtnActive]}
              onPress={() => setTab('CREATE')}
            >
              <Text style={[styles.tabText, tab === 'CREATE' && styles.tabTextActive]}>
                {tr('+ नया काम पोस्ट करें', '+ Post New Job', '+ Naya Kaam Post Karein')}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 12 }}>
            {tab === 'CREATE' ? (
              <View style={styles.formCard}>
                <Text style={styles.label}>{tr('काम का शीर्षक *', 'Job Title *', 'Kaam ka Title *')}</Text>
                <TextInput
                  style={styles.input}
                  value={title}
                  onChangeText={setTitle}
                  placeholder={tr('जैसे: 2 BHK किचन मॉड्यूलर + प्लंबिंग मरम्मत', 'e.g. 2 BHK Kitchen Renovation & Plumbing', 'e.g. 2 BHK Modular Kitchen')}
                  placeholderTextColor="#94A3B8"
                />

                <Text style={styles.label}>{tr('मुख्य श्रेणी चुनें', 'Trade / Category', 'Category')}</Text>
                <View style={styles.chipGrid}>
                  {JOB_TRADE_PRESETS.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.catChip, category === p.id && styles.catChipActive]}
                      onPress={() => setCategory(p.id)}
                    >
                      <Text style={[styles.catChipText, category === p.id && { color: '#FFFFFF' }]}>
                        {language === 'en' ? p.en : p.hi}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.twoCol}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>{tr('अनुमानित बजट (₹)', 'Target Budget (₹)', 'Budget (₹)')}</Text>
                    <TextInput
                      style={styles.input}
                      value={budget}
                      onChangeText={setBudget}
                      keyboardType="numeric"
                      placeholder="25000"
                      placeholderTextColor="#94A3B8"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>{tr('शुरू करने की तारीख', 'Preferred Schedule', 'Kab Shuru Karna Hai')}</Text>
                    <TextInput
                      style={styles.input}
                      value={schedulePreference}
                      onChangeText={setSchedulePreference}
                      placeholder={tr('इसी सप्ताह / कल सुबह', 'This week', 'Isi saptah')}
                      placeholderTextColor="#94A3B8"
                    />
                  </View>
                </View>

                <Text style={styles.label}>{tr('माप / क्षेत्रफल (Measurements)', 'Measurements / Area', 'Size / Measurements')}</Text>
                <TextInput
                  style={styles.input}
                  value={measurements}
                  onChangeText={setMeasurements}
                  placeholder={tr('जैसे: 10x8 फीट किचन, 2 कमरे', 'e.g. 10x8 ft kitchen, 450 sq.ft', 'e.g. 10x8 ft')}
                  placeholderTextColor="#94A3B8"
                />

                <Text style={styles.label}>{tr('मटेरियल जरूरत (Material Preference)', 'Material Needs', 'Material Preference')}</Text>
                <TextInput
                  style={styles.input}
                  value={materialNeeds}
                  onChangeText={setMaterialNeeds}
                  placeholder={tr('केवल लेबर / मटेरियल सहित ठेका', 'Labor only / With Material', 'With material ya labor only')}
                  placeholderTextColor="#94A3B8"
                />

                <Text style={styles.label}>{tr('काम का पूरा विवरण', 'Detailed Work Description', 'Poora Vivaran')}</Text>
                <TextInput
                  style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  placeholder={tr('साइट स्थिति, मंजिल, पानी/बिजली सुविधा आदि लिखें...', 'Describe site condition, floor level, specific expectations...', 'Site details likhein...')}
                  placeholderTextColor="#94A3B8"
                />

                <View style={styles.photoBar}>
                  <TouchableOpacity style={styles.photoBtn} onPress={handleAddPhoto}>
                    <Ionicons name="camera-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.photoBtnText}>{tr('साइट फोटो जोड़ें', 'Attach Site Photo', 'Photo Jodein')}</Text>
                  </TouchableOpacity>
                  {photos.length > 0 && <Text style={styles.photoCount}>📸 {photos.length} attached</Text>}
                </View>

                <TouchableOpacity
                  style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                  disabled={submitting}
                  onPress={handleCreateJob}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitBtnText}>{tr('📢 काम पोस्ट करें व कोटेशन मांगें', '📢 Post Job for Quotes', '📢 Post Job')}</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : loading ? (
              <ActivityIndicator size="large" color={COLORS.primary} style={{ marginVertical: 24 }} />
            ) : jobs.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>{tr('अभी कोई खुला जॉब पोस्ट नहीं है', 'No open job posts yet', 'Abhi koi open job post nahi hai')}</Text>
                <TouchableOpacity style={styles.submitBtn} onPress={() => setTab('CREATE')}>
                  <Text style={styles.submitBtnText}>{tr('+ पहला काम पोस्ट करें', '+ Create First Job Post', '+ Post Job')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              jobs.map((job) => {
                const bids = Array.isArray(job.bids) ? job.bids : [];
                return (
                  <View key={job.id} style={styles.jobCard}>
                    <View style={styles.jobHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.jobTitle}>{job.title}</Text>
                        <Text style={styles.jobMeta}>
                          📍 {job.locality || job.city} • 💰 {job.budget ? `₹${job.budget.toLocaleString('en-IN')}` : tr('बजट खुला', 'Open Budget', 'Open Budget')} • 🗓 {job.schedulePreference || tr('लचीला समय', 'Flexible', 'Flexible')}
                        </Text>
                      </View>
                      <View style={[styles.statusBadge, job.status === 'AWARDED' ? { backgroundColor: '#DCFCE7' } : { backgroundColor: '#EFF6FF' }]}>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: job.status === 'AWARDED' ? '#047857' : '#1D4ED8' }}>
                          {job.status}
                        </Text>
                      </View>
                    </View>
                    {!!job.description && <Text style={styles.jobDesc}>{job.description}</Text>}
                    {!!job.measurements && <Text style={styles.jobExtra}>📐 {job.measurements}</Text>}
                    {Array.isArray(job.photos) && job.photos.length > 0 && (
                      <ScrollView horizontal style={{ marginTop: 6 }}>
                        {job.photos.map((p, idx) => (
                          <Image key={idx} source={{ uri: p }} style={styles.thumb} />
                        ))}
                      </ScrollView>
                    )}

                    <Text style={styles.bidsHeading}>
                      {tr(`प्राप्त बोलियाँ / कोटेशन (${bids.length})`, `Received Bids (${bids.length})`, `Bids (${bids.length})`)}
                    </Text>

                    {bids.length === 0 ? (
                      <Text style={styles.noBidsText}>
                        {tr('ठेकेदारों की बोलियाँ आने पर यहाँ साइड-बाई-साइड दिखेंगी।', 'Waiting for contractor bids...', 'Bids aane par yahan dikhengi.')}
                      </Text>
                    ) : (
                      bids.map((bid) => (
                        <View key={bid.id} style={styles.bidCard}>
                          <View style={styles.bidTop}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.bidName}>{bid.contractorName}</Text>
                              <Text style={styles.bidSub}>
                                ⏱ {bid.estimatedDays} {tr('दिन', 'days', 'days')} • {bid.materialIncluded ? tr('मटेरियल सहित', 'Material Included', 'With Material') : tr('केवल लेबर', 'Labor Only', 'Labor Only')}
                              </Text>
                            </View>
                            <Text style={styles.bidAmt}>₹{Number(bid.amount || 0).toLocaleString('en-IN')}</Text>
                          </View>
                          <Text style={styles.bidScope}>{bid.scopeSummary}</Text>
                          {!!bid.warrantyText && <Text style={styles.bidWarranty}>🛡️ {bid.warrantyText}</Text>}
                          {Array.isArray(bid.questions) && bid.questions.length > 0 && (
                            <View style={styles.qaBox}>
                              {bid.questions.map((q, qi) => (
                                <Text key={qi} style={styles.qaLine}>• {q.senderName}: {q.text}</Text>
                              ))}
                            </View>
                          )}

                          {job.status !== 'AWARDED' && bid.status !== 'REJECTED' && (
                            <View style={{ marginTop: 8, gap: 6 }}>
                              <View style={styles.qInputRow}>
                                <TextInput
                                  style={styles.qInput}
                                  value={questionDrafts[bid.id] || ''}
                                  onChangeText={(val) => setQuestionDrafts((p) => ({ ...p, [bid.id]: val }))}
                                  placeholder={tr('ठेकेदार से सवाल पूछें...', 'Ask question about quote...', 'Sawal puchein...')}
                                  placeholderTextColor="#94A3B8"
                                />
                                <TouchableOpacity
                                  style={styles.askBtn}
                                  onPress={() => handleBidAction(job.id, bid.id, 'ASK_QUESTION')}
                                >
                                  <Text style={styles.askBtnText}>{tr('पूछें', 'Ask', 'Ask')}</Text>
                                </TouchableOpacity>
                              </View>
                              <View style={styles.bidActions}>
                                <TouchableOpacity
                                  style={[styles.actChip, { backgroundColor: '#FEF3C7' }]}
                                  onPress={() => handleBidAction(job.id, bid.id, 'SHORTLIST')}
                                >
                                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#92400E' }}>
                                    ⭐ {bid.status === 'SHORTLISTED' ? 'Shortlisted' : tr('शॉर्टलिस्ट', 'Shortlist', 'Shortlist')}
                                  </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={[styles.actChip, { backgroundColor: '#DCFCE7' }]}
                                  onPress={() => handleBidAction(job.id, bid.id, 'ACCEPT')}
                                >
                                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#047857' }}>
                                    ✅ {tr('चुनें व बुकिंग पक्की करें', 'Award Bid', 'Select & Book')}
                                  </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={[styles.actChip, { backgroundColor: '#FEE2E2' }]}
                                  onPress={() => handleBidAction(job.id, bid.id, 'REJECT')}
                                >
                                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#B91C1C' }}>
                                    {tr('हटाएं', 'Decline', 'Reject')}
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}
                        </View>
                      ))
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, maxHeight: '90%', width: '95%', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  tabBtnActive: { borderBottomWidth: 3, borderBottomColor: COLORS.primary, backgroundColor: '#EFF6FF' },
  tabText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  tabTextActive: { color: COLORS.primary, fontWeight: '800' },
  formCard: { gap: 8 },
  label: { fontSize: 12, fontWeight: '800', color: '#1E293B', marginTop: 4 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: '#0F172A' },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC' },
  catChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catChipText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  twoCol: { flexDirection: 'row', gap: 10 },
  photoBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  photoBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  photoCount: { fontSize: 12, color: '#047857', fontWeight: '700' },
  submitBtn: { backgroundColor: COLORS.primary, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center', marginTop: 6 },
  submitBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  emptyBox: { alignItems: 'center', paddingVertical: 30, gap: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#334155' },
  jobCard: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12 },
  jobHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  jobTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  jobMeta: { fontSize: 12, color: '#475569', marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  jobDesc: { fontSize: 12, color: '#334155', marginTop: 6 },
  jobExtra: { fontSize: 11, color: '#64748B', marginTop: 4 },
  thumb: { width: 64, height: 48, borderRadius: 6, marginRight: 6, backgroundColor: '#E2E8F0' },
  bidsHeading: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  noBidsText: { fontSize: 12, color: '#64748B', marginTop: 4 },
  bidCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 10, marginTop: 6 },
  bidTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  bidName: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  bidSub: { fontSize: 11, color: '#64748B' },
  bidAmt: { fontSize: 15, fontWeight: '900', color: '#047857' },
  bidScope: { fontSize: 12, color: '#334155', marginTop: 4 },
  bidWarranty: { fontSize: 11, color: '#047857', marginTop: 3 },
  qaBox: { backgroundColor: '#F8FAFC', padding: 6, borderRadius: 6, marginTop: 6 },
  qaLine: { fontSize: 11, color: '#475569' },
  qInputRow: { flexDirection: 'row', gap: 6 },
  qInput: { flex: 1, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, fontSize: 12, color: '#0F172A' },
  askBtn: { backgroundColor: '#334155', paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  askBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  bidActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
});
