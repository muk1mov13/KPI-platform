import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { Star, Send, CheckCircle } from 'lucide-react';
import { surveysAPI } from '../../api';

export default function PublicSurveyPage() {
  const { token } = useParams();
  const [survey, setSurvey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    surveysAPI.getPublic(token)
      .then(r => setSurvey(r.data.data))
      .catch(e => setError(e.response?.data?.detail || 'So\'rovnoma topilmadi'))
      .finally(() => setLoading(false));
  }, [token]);

  const submit = async () => {
    if (!rating) return toast.error('Reyting bering (1-5)');
    setSending(true);
    try {
      await surveysAPI.respondPublic(token, { rating, comment });
      setSubmitted(true);
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Xato yuz berdi');
    } finally {
      setSending(false);
    }
  };

  const starLabels = ['', 'Juda yomon', 'Yomon', 'O\'rtacha', 'Yaxshi', 'A\'lo'];

  if (loading) return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
      <div className="text-white text-lg">Yuklanmoqda...</div>
    </div>
  );

  if (error) return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
      <div className="bg-slate-800 rounded-2xl p-8 max-w-md text-center border border-red-800/40">
        <p className="text-red-400 text-xl font-bold mb-2">⚠️ Xato</p>
        <p className="text-slate-400">{error}</p>
      </div>
    </div>
  );

  if (submitted) return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
      <div className="bg-slate-800 rounded-2xl p-10 max-w-md text-center border border-green-800/40 shadow-2xl">
        <CheckCircle className="text-green-400 mx-auto mb-4" size={56} />
        <h2 className="text-2xl font-bold text-white mb-2">Rahmat!</h2>
        <p className="text-slate-400">Javobingiz qabul qilindi. Fikringiz muhim!</p>
        <div className="flex justify-center gap-1 mt-4">
          {[1,2,3,4,5].map(i => (
            <Star key={i} size={24} className={i <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-slate-600'} />
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="bg-slate-800/80 backdrop-blur-sm rounded-2xl p-8 w-full max-w-lg border border-slate-700/60 shadow-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-purple-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Star className="text-purple-400" size={32} />
          </div>
          <h1 className="text-2xl font-bold text-white">{survey.title}</h1>
          <p className="text-slate-400 mt-2">
            O'qituvchi: <span className="text-purple-400 font-medium">{survey.teacher_name}</span>
          </p>
          <p className="text-slate-500 text-sm mt-1">Oy: {survey.month}/{survey.year}</p>
        </div>

        {/* Rating stars */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-300 mb-3 text-center">
            O'qituvchini baholang *
          </label>
          <div className="flex justify-center gap-3 mb-2">
            {[1,2,3,4,5].map(i => (
              <button key={i}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(0)}
                onClick={() => setRating(i)}
                className="transition-transform hover:scale-125">
                <Star size={40}
                  className={i <= (hover || rating)
                    ? 'text-yellow-400 fill-yellow-400'
                    : 'text-slate-600'}
                />
              </button>
            ))}
          </div>
          {(hover || rating) > 0 && (
            <p className="text-center text-sm text-yellow-400 font-medium animate-fade-in">
              {starLabels[hover || rating]}
            </p>
          )}
        </div>

        {/* Comment */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-300 mb-2">
            Izoh (ixtiyoriy)
          </label>
          <textarea value={comment} onChange={e => setComment(e.target.value)}
            rows={4} placeholder="O'qituvchi haqida fikringizni yozing..."
            className="w-full bg-slate-700/60 border border-slate-600 rounded-xl px-4 py-3 text-white text-sm placeholder-slate-500 resize-none focus:outline-none focus:border-purple-500 transition-colors"
          />
        </div>

        {/* Notice */}
        <div className="bg-blue-900/20 border border-blue-800/30 rounded-lg p-3 mb-5">
          <p className="text-blue-400 text-xs text-center">
            🔒 Javobingiz anonim. Ismi yoki ma'lumotingiz saqlanmaydi.
          </p>
        </div>

        {/* Submit */}
        <button onClick={submit} disabled={sending || !rating}
          className="w-full py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all">
          {sending ? (
            <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Yuborilmoqda...</>
          ) : (
            <><Send size={16} /> Javobni yuborish</>
          )}
        </button>

        <p className="text-center text-xs text-slate-600 mt-4">
          OXU KPI Tizimi — Ta'lim sifatini yaxshilash uchun
        </p>
      </div>
    </div>
  );
}
