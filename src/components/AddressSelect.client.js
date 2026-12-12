"use client";
import { useEffect, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
// Hardcoded mohalla dropdown (Bilaspur + Raipur). Every area is its own entry, none nested.
// Value is a plain string "Mohalla, City", same as User.address.
// ponytail: static list, add a name here to extend it.

const BILASPUR = `Kalibadi,Aamabagicha,Adarsh Nagar,Ajay Nagar,Alok Nagar,Ambedkar Nagar,Amrit Nagar,Anand Vihar,Anjani Nagar,Arpa Colony,Arpa Nagar,Ashirwad Nagar,Azad Nagar,Badi Masjid Area,Bagdewa,Bahtarai Road,Baikunth Nagar,Balco Colony,Bapu Nagar,Barkuhi,Basti Para,Behind Bus Stand,Bhagat Singh Nagar,Bhawani Nagar,Bheem Nagar,Bilha,Bilha Road,Birkona,Boirdadar,Borsi,Chakarbhatha,Chandrakhuri,Chhattisgarh Housing Board Colony,Chhatrapati Nagar,Chuchuhiyapara,CMD Chowk,Dahi Mandi,Dayanand Nagar,Deewan Bagh,Dev Nagar,Dhanvantari Nagar,Dwarka Nagar,Ekta Nagar,Garden Colony,Geetanjali Nagar,Girija Nagar,Gita Nagar,Gopi Nagar,Gram Panchayat Colony,Gudiyapara,Hanuman Nagar,Hari Om Nagar,Harijan Basti,Hirapur,Idgah Chowk,Imli Para,Janta Colony,Jeevan Nagar,Jhulelal Nagar,Jodhpur Colony,Kabristan Road,Kaladas Colony,Kalyan Nagar,Kanchan Nagar,Karbala Road,Karamchari Nagar,Kasturba Colony,Khapri,Khatik Para,Kirar Para,Kotwali Area,Krishna Nagar,Krishna Vihar,Kumhar Para,Lakshmi Nagar,Laxmi Nagar,Lohar Para,Mahaveer Nagar,Mahadev Para,Maharshi Nagar,Malviya Nagar,Mangal Pandey Nagar,Manohar Nagar,Maruti Nagar,Mathura Nagar,Mausi Para,Mehta Colony,Meenakshi Nagar,Model Town,Mominpura,Mohan Nagar,Motimahal,Nagar Nigam Colony,Nai Basti,Nanda Nagar,Nayapara,Neelkanth Nagar,New Shanti Nagar,NTPC Colony,Padmini Nagar,Pancham Nagar,Panchsheel Nagar,Parijat Nagar,Park Road,Parsada,Pathak Para,Pawan Nagar,Pragati Vihar,Prem Nagar,Pulia Nagar,Purani Mandi,Radha Nagar,Raghunath Nagar,Rahul Nagar,Rajiv Nagar,Raj Mahal Chowk,Rajpath,Ram Mandir Area,Ramanuj Nagar,Ravidas Nagar,Rani Durgavati Nagar,Rohini Nagar,Sadar Bazar,Sakri,Sanjay Nagar,Santosh Nagar,Saraipali Road,Sarojini Nagar,Satya Nagar,Satnami Para,Shaheed Nagar,Shanti Vihar,Sharda Nagar,Sheetla Nagar,Shiv Vihar,Shivam Colony,Shri Ram Nagar,Siddharth Nagar,Singhdwar,Sipat Road,SECL Colony,South Eastern Railway Colony,Sood Colony,Stadium Road,Sunder Vihar,Surya Nagar,Swarn Nagar,Tagore Nagar,Talapara,Tarbahar Road,Teacher Colony,Teliyapara,Thakur Para,Tikaripara,Transport Nagar,Tulsi Nagar,Udai Nagar,Upadhyay Para,Vaishali Nagar,Vallabh Nagar,Vasant Vihar,Vikas Nagar,Vijay Nagar,Vishwakarma Nagar,Vrindavan Colony,Yashwant Nagar,Yogi Nagar,Agrasen Chowk,Akaltara Road,Amaltas Colony,Anand Nagar,Ashok Nagar,Atal Awas,Bahatrai,Bajrang Nagar,Balaji Nagar,Bamhni,Barela,Basant Vihar,Bendri,Bharat Nagar,Bhartiya Nagar,Bhaiya Nagar,Bilaspur Railway Colony,Bodri,Bohdipara,Brahmpuri,Budhwari Bazar,Bus Stand Area,Chandni Chowk,Chhatti Nagar,Chingrajpara,Civil Lines,Cholapara,Coal Nagar,Commercial Complex,Court Road,Dayalband,Deorikhurd,Devkinandan Nagar,Dindayal Nagar,Durga Nagar,Gandhi Nagar,Gaurav Path,Ghutku,Gol Bazar,Gondpara,Gopalpur,Gurunanak Chowk,Gurudwara Road,Hemu Nagar,Hemunagar,Indira Nagar,Jaripara,Jarhabhata,Jawahar Nagar,Jarhi,Jora Pul,Kabir Nagar,Kachheri Road,Kargi Road,Kasturba Nagar,Khamtarai,Khamhardih,Kone,Kota Road,Kududand,Kusmunda,Lal Khadan,Link Road,Lingiyadih,Lokmanya Nagar,Madhav Nagar,Madhuban Colony,Mangla,Mangla Chowk,Mahamaya Nagar,Mini Mata Chowk,Mope,Mudhipara,Munda,Nehru Nagar,Nehru Chowk,Netaji Subhash Chowk,Nutan Chowk,Old Bilaspur,Paramhans Nagar,Patel Nagar,Purani Basti,Puranipara,Rajendra Nagar,Rajkishore Nagar,Ram Nagar,Ramsagarpara,Ratanpur Road,Raja Raghuraj Singh Nagar,Rawatpura,Ravi Nagar,Railway Station Area,Rani Sati Nagar,Saraswati Nagar,Sarkanda,Sariya Para,Sendri,Shanti Nagar,Shastri Chowk,Shastri Nagar,Shivaji Nagar,Shiv Nagar,Shiv Tekri,Sirgitti,Sindhi Colony,Subhash Nagar,Sukh Sagar,Sunder Nagar,Sunder Nagar Colony,Telipara,Tifra,Tilak Nagar,Torwa,Tricolor Colony,Udaypur,Usalapur,Vyapar Vihar,Vidya Nagar,Vinoba Nagar,Vivekanand Nagar,Yadunandan Nagar,Zari Bazar,Byron Bazar,Mangla Vihar,Seepat Road,Sarkanda Colony,Nehru Nagar Extension,Gayatri Nagar,Rajeev Gandhi Chowk,Telephone Exchange Road,Mahadev Ghat,Lalkhadan Colony,Kashi Ram Nagar,Maharana Pratap Nagar,Kothari Nagar,Muktidham Road,Gudhiyari Bilaspur,Tarbahar,Ganesh Nagar,Jagrati Nagar,Sai Nagar,Rama Nagar,Shakti Nagar,Chaitanya Nagar,Vinayak Nagar,Narmada Nagar,Gayatri Vihar`;

const RAIPUR = `Moti Nagar,Chaurasiya Colony,Jarway,Priydarshani Nagar,Kashiram Nagar,Kukri Para,Adarsh Nagar,Ambedkar Nagar,Anand Nagar,Anjora,Ashoka Ratan,Awanti Vihar,Baijnath Para,Balaji Nagar,Baloda Bazar Road,Bapu Nagar,Barnai,Basant Vihar,Bhagwati Nagar,Bhavani Nagar,Bhilai Nagar,Bhatapara Road,Bhawani Nagar,Bheem Nagar,Bijuri,Bodhi Nagar,Buddha Vihar,Byron Bazar,Chandkhuri Road,Changorabhata,Chhatauna,Chhattisgarh Nagar,Chota Para,Dagania,Darri Para,Dau Kalyan Singh Nagar,Dayanand Nagar,Deep Nagar,Dev Nagar,Devpuri,Dharampura,Dr Bhimrao Ambedkar Nagar,Durg Road,Durga Nagar,Ekta Nagar,Ganesh Nagar,Ganj Para,Gayatri Nagar,Ghadi Chowk,Gokul Nagar,Gopal Nagar,Gram Parsada,Gudhiyari Road,Guru Ghasidas Nagar,Hanuman Nagar,Harijan Basti,Harmu,Hirapur,Indira Nagar,Jagannath Nagar,Jai Prakash Nagar,Janta Colony,Jawahar Nagar,Jeevan Nagar,Jhanda Chowk,Kabir Nagar,Kamal Vihar,Kamal Nagar,Karmachari Nagar,Katia,Kewal Nagar,Khairagarh Road,Khapri,Khorsi,Kolhapuri Para,Krishna Nagar,Kuber Nagar,Kumhari,Kunda,Lakshmi Nagar,Laxmi Nagar,Lal Ganga,Lalbagh,Mahadev Para,Mahamaya Para,Mahaveer Nagar,Malviya Nagar,Manas Nagar,Mandir Para,Manohar Nagar,Maruti Nagar,Mathura Nagar,Mausi Para,Mohan Nagar,Mominpara,Motilal Nagar,Mudipar,Nai Basti,Nagpura,Nanda Nagar,Nayapara,Nehru Chowk,Netaji Nagar,New Colony,Padmanabhpur,Panchsheel Nagar,Parijat Nagar,Pathak Para,Pawan Nagar,Pensioner Para,Prem Nagar,Pulgaon,Purani Mandi,Radha Nagar,Raghunath Nagar,Rahul Nagar,Raj Nagar,Rajiv Nagar,Ramkund,Ramnagar Chowk,Rani Durgavati Nagar,Ravidas Nagar,Raza Nagar,Rohini Nagar,Sadar,Sanjay Nagar,Santosh Nagar,Saraswati Nagar,Satnami Para,Shaheed Nagar,Shanti Nagar,Sharda Nagar,Sheetla Nagar,Shiv Vihar,Shivaji Nagar,Shri Ram Nagar,Siddharth Nagar,Sindhi Colony,Sonkar Para,Sonia Gandhi Nagar,Sri Nagar,Subhash Nagar,Sunder Vihar,Surya Nagar,Tagore Nagar,Teliyapara,Telibandha Talab,Thakur Para,Tilak Nagar,Transport Nagar,Tulsi Nagar,Udai Nagar,Vaishali Nagar,Vallabh Nagar,Vasant Vihar,Vikas Nagar,Vijay Nagar,Vishwakarma Nagar,Vrindavan Colony,Yadav Para,Yogi Nagar,Purani Basti Kankali Para,Rajiv Nagar Raipur,Shankar Nagar Extension,Kota Road,Dhamtari Road,Tikrapara Colony,Samta Colony Chowk,Pachpedi Naka Chowk,Ganj,Kharun,Tuman,Mana,Mana Camp,Amanaka,Sejbahar,Sarora,Nawa Raipur,Rakhi,Kanhaiya Nagar,Pandri Bus Stand,Fafadih Nagar,Jora,Boria,Chhatauna Colony,Abhanpur,Amapara,Amlidih,Anupam Nagar,Ashwini Nagar,Avanti Vihar,Bairan Bazar,Bajrang Nagar,Bhanpuri,Birgaon,Bhatagaon,Bhagat Singh Chowk,Bhaiyathan,Boriyakala,Brahmapara,Budhapara,Budhitalab,Chandni Chowk,Chandra Nagar,Choubey Colony,Civil Lines,Daga Colony,Dalda Para,Dalganjan,Danganiya,Deendayal Upadhyay Nagar,Devendra Nagar,Dharsiwa,Fafadih,Fafadih Chowk,Gandhi Nagar,Gaurav Path,Geeta Nagar,Gole Bazar,Gudhiyari,Gudiyari,Guru Teg Bahadur Nagar,Kachna,Kankalipara,Kota,Kharora,Khamardih,Khamtarai,Kushalpur,Kosa Nagar,Lakhe Nagar,Lodhipara,Lalpur,Magneto Mall Area,Mahadev Ghat,Mahoba Bazar,Mandir Hasaud,Mangal Bazar,Mathpurena,Maudhapara,Moudhapara,Mowa,Naya Raipur,Nehru Nagar,New Rajendra Nagar,Pandri,Pandri Tarai,Pachpedi Naka,Pragati Nagar,Purani Basti,Raja Talab,Rajendra Nagar,Ram Nagar,Ravi Nagar,Ravigram,Ring Road,Saddu,Samta Colony,Santoshi Nagar,Sarona,Shankar Nagar,Shailendra Nagar,Shastri Bazar,Shastri Chowk,Shiv Nagar,Sundar Nagar,Sunder Nagar,Tatibandh,Telibandha,Tikrapara,Vidhan Sabha Road,Vidya Nagar,Vivekanand Nagar,Vip Road,Yati Yatan Lal Nagar,Jaistambh Chowk,Katora Talab,Bijli Office Chowk,Sadar Bazar,Sapre Para,Raikhedi,Rawabhata,Siltara,Urla,Tilda,Kabir Nagar,Khamhardih,Kosmi,Gondwara,Mohaba Bazar,Purena,Bhilai Road,Sector 20 Naya Raipur`;

const parse = (s, city) =>
    [...new Set(s.split(",").map((x) => x.trim()).filter(Boolean))].sort().map((n) => `${n}, ${city}`);

const GROUPS = [["Bilaspur", parse(BILASPUR, "Bilaspur")], ["Raipur", parse(RAIPUR, "Raipur")]];


export default function AddressSelect({ value, onChange, raipur: raipurHint }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [raipur, setRaipur] = useState(() => !!value?.endsWith(", Raipur"));
    // follow the area masjid's city when it is picked
    useEffect(() => { if (raipurHint !== undefined) setRaipur(raipurHint); }, [raipurHint]);
    const q = query.trim().toLowerCase();
    const matches = GROUPS[raipur ? 1 : 0][1].filter((a) => a.toLowerCase().includes(q));
    const pick = (v) => { onChange(v); setOpen(false); setQuery(""); };

    return (
        <div className="w-full min-w-0 space-y-2">
            <div className="flex justify-end">
                <div className="flex rounded-full bg-primary/10 p-1 text-xs font-semibold">
                    {[false, true].map((r) => (
                        <button key={String(r)} type="button" aria-pressed={raipur === r}
                            onClick={() => { setRaipur(r); setQuery(""); setOpen(true); }}
                            className={`px-3 py-1.5 rounded-full ${raipur === r ? "bg-primary text-primary-content" : "text-base-content/70"}`}>
                            {r ? "Raipur" : "Bilaspur"}
                        </button>
                    ))}
                </div>
            </div>
            <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
                className="flex items-center gap-3 w-full min-h-12 px-4 py-2 rounded-xl border border-primary/40 text-left text-sm">
                <MapPin className="w-4 h-4 shrink-0 text-base-content/50" />
                <span className={`flex-1 min-w-0 truncate ${value ? "text-base-content" : "text-base-content/50"}`}>{value || "Select your area / mohalla"}</span>
                <ChevronDown className={`w-4 h-4 shrink-0 text-base-content/50 ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
                <div className="rounded-xl border border-primary/40 bg-base-100 overflow-hidden">
                    <input type="search" placeholder="Search mohalla..." value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                        className="w-full h-11 px-4 bg-transparent text-sm text-base-content border-b border-primary/20 focus:outline-none" />
                    <ul className="max-h-60 overflow-y-auto overscroll-contain">
                        {matches.length === 0 ? (
                            <li className="px-4 py-3 text-sm text-base-content/60">No match</li>
                        ) : matches.map((a) => (
                            <li key={a}>
                                <button type="button" onClick={() => pick(a)}
                                    className={`w-full text-left px-4 py-3 text-sm ${a === value ? "bg-primary/15 font-semibold" : ""}`}>{a}</button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
