import { show, visibleTabs } from "../runtime/navigation.js";

function instructions(role) {
  const admin = role === "ADMIN";
  return {
    dash: {
      purpose: "Xem nhanh số vụ, số người chết và bị thương, sau đó tìm các vụ tạo nên một con số trên biểu đồ.",
      tasks: [
        ["Chọn phạm vi thống kê",
          "Chọn “Văn phòng QLĐB”, “Tuyến đường” và “Năm hiển thị”. Để xem một khoảng cụ thể, chọn kỳ báo cáo hoặc điền “Từ ngày” và “Đến ngày”.",
          "Ở “Nhóm quản lý tuyến”, chọn nhóm A để xem các đoạn do Văn phòng quản lý trực tiếp, nhóm B để xem các đoạn BOT / doanh nghiệp dự án (DNDA), hoặc “Tất cả (A + B)” để xem cả hai.",
        ],
        ["Tìm các vụ trên biểu đồ",
          "Rê chuột lên cột, lát cắt hoặc điểm để xem số liệu. Bấm vào phần muốn phân tích để lọc các vụ tương ứng.",
          "Kéo xuống “Chi tiết dữ liệu đang chọn”. Chọn “Nhiều người bị thương trước” để ưu tiên các vụ có nhiều người bị thương, rồi bấm “Xuất Excel danh sách này” nếu cần.",
        ],
      ],
      note: "Nếu số vụ ít hơn dự kiến, bấm “Xóa lọc chéo”, xóa từ khóa trong bảng chi tiết rồi kiểm tra bộ lọc chung. Để tìm cả vụ cũ, chọn “Tất cả các năm”.",
    },
    map: {
      purpose: "Xác định vị trí vụ tai nạn trên tuyến, xem các điểm lân cận và đối chiếu với hình ảnh hiện trường.",
      tasks: [
        ["Tìm vị trí",
          "Chọn tuyến và khoảng thời gian ở bộ lọc chung. Bật “Hiện tuyến đường” rồi phóng to đoạn cần xem.",
          "Đọc chú giải để phân biệt điểm hay xảy ra TNGT, điểm tiềm ẩn và vụ thông thường. Với tuyến từ Excel, đường màu cam là đoạn BOT, đường xanh lục là đoạn quản lý trực tiếp.",
          "Bấm vào điểm đánh dấu để đối chiếu lý trình và ngày giờ. Chọn “Xem chi tiết vụ” để đọc hồ sơ, sau đó bấm “Đóng” để trở lại bản đồ.",
        ],
        ["Xem khu vực xung quanh",
          "Dùng nút chọn lớp nền ở góc phải bản đồ để chuyển sang ảnh vệ tinh hoặc địa hình.",
          "Mở Google Maps hoặc Street View từ điểm đánh dấu để xem vị trí cụ thể. Nếu cần xem cả khu vực, chọn “Mở khu vực đang xem trong Google Maps”.",
        ],
      ],
      note: "Tuyến sơ họa chỉ dùng để tham khảo. Nếu vị trí hiển thị khác hồ sơ, hãy kiểm tra lại tên tuyến, lý trình và tọa độ trong dữ liệu vụ.",
    },
    entry: {
      purpose: "Ghi nhận một vụ TNGT mới từ hồ sơ hoặc nhập nhiều vụ cùng lúc theo mẫu Excel.",
      tasks: [
        ["Nhập một vụ",
          "Điền ngày giờ xảy ra, tuyến đường và Văn phòng QLĐB. Tại “Hình thức quản lý tuyến”, giữ “Tự động theo danh mục tuyến” nếu muốn tra theo lý trình.",
          "Tách lý trình thành hai phần. Với Km1205+025, nhập 1205 vào ô Km và 25 vào ô m. Phần mét nhận giá trị từ 0 đến 999.",
          "Nhập số người chết, số người bị thương, phương tiện và nguyên nhân. Kiểm tra mức độ gợi ý, hiện trạng mặt đường và hệ thống an toàn giao thông.",
          "Nếu chưa có kết luận về nguyên nhân do hạ tầng, chọn “Chưa xác định”. Điền diễn biến hoặc để trống để phần mềm tự tạo, rồi bấm “Lưu vụ TNGT”.",
        ],
        ["Nhập nhiều vụ từ Excel",
          "Trong “Nhập hàng loạt từ Excel”, bấm “Tải file mẫu”. Giữ nguyên tiêu đề cột và điền mỗi vụ một dòng. Ví dụ ngày giờ hợp lệ là 07/11/2026 14:30.",
          admin
            ? "Trước khi chọn file, nếu vụ trùng nhưng số người chết hoặc bị thương khác nhau, chọn “giữ số liệu cũ” hoặc “cập nhật theo file mới” theo hồ sơ đã xác minh."
            : "Nhân viên chỉ thêm được vụ mới. Phần mềm giữ nguyên vụ đã có. Nếu cần sửa số liệu cũ, hãy liên hệ quản trị viên.",
          "Chọn file đã điền. Nếu có vụ chưa khớp Danh mục tuyến, bấm “Xem chi tiết” để đối chiếu diễn biến và vị trí. Chọn đoạn tại cột “Gán đoạn tuyến”, kiểm tra Văn phòng rồi bấm “Tiếp tục nhập”.",
          "Kiểm tra kết quả nhập và các dòng báo lỗi trước khi nhập lại.",
        ],
      ],
      note: "Mở “Danh sách vụ”, lọc đúng ngày và tuyến, rồi đối chiếu giờ xảy ra, lý trình và số nạn nhân với hồ sơ gốc.",
    },
    list: {
      purpose: "Tra cứu từng vụ, đọc diễn biến và xuất danh sách theo loại tai nạn hoặc phân loại vị trí.",
      tasks: [
        ["Thu hẹp danh sách",
          "Chọn tuyến, Văn phòng và thời gian. Trong ô “Mọi phân loại vị trí”, chọn nhóm muốn xem, chẳng hạn “Điểm tiềm ẩn TNGT”.",
          "Trong “Mọi loại vụ”, chọn “TNGT có người chết”, “TNGT chỉ có người bị thương” hoặc “Va chạm”. Nhập thêm từ khóa vào ô “Tìm kiếm” nếu cần.",
          "Bấm “Hiện thêm” để đọc diễn biến dài. Dùng “Trước”, “Sau” hoặc nhập số trang để chuyển đến phần cần xem.",
        ],
        admin && ["Sửa thông tin một vụ",
          "Đối chiếu thời gian, tuyến và lý trình trước khi bấm “Sửa” ở dòng tương ứng.",
          "Chỉnh thông tin rồi bấm “Lưu thay đổi”. Nếu vừa đổi ngày hoặc tuyến, điều chỉnh bộ lọc để tìm lại vụ theo thông tin mới.",
        ],
      ],
      note: "Kiểm tra tổng số vụ cạnh tiêu đề trước khi bấm “Xuất Excel”. File chứa tất cả các trang khớp điều kiện. Ví dụ, có 80 kết quả và mỗi trang hiện 50 vụ thì file vẫn gồm 80 vụ.",
    },
    black: {
      purpose: "Xác định các đoạn tuyến được phân loại, xem căn cứ của từng kết quả và theo dõi tình trạng xử lý.",
      tasks: [
        ["Đọc kết quả phân loại",
          "Chọn tuyến, Văn phòng và nhóm quản lý. Xem thời gian quét và tiêu chí hiển thị trên trang.",
          admin && "Trong “Độ dài đoạn quét”, chọn 500 m hoặc 1.000 m. Kiểm tra lại ranh giới các đoạn sau khi đổi độ dài.",
          "Tìm đoạn theo lý trình đầu và cuối, rồi đọc cột “Điều kiện đạt”. Phân biệt “Vụ có người chết” với “Chết”. Một vụ có hai người chết được tính là một vụ ở cột đầu và hai người ở cột sau.",
          "Mở phần “Rà soát từng vụ” và bấm “Chi tiết” ở dòng cần xem để đối chiếu diễn biến, lý trình, số nạn nhân và nguyên nhân do hạ tầng.",
        ],
        ["Theo dõi và xuất hồ sơ",
          admin && "Bấm “Xử lý / hồ sơ” ở dòng cần cập nhật, chọn trạng thái xử lý, điền thông tin liên quan rồi bấm “Lưu”.",
          "Bấm “Xuất hồ sơ” trên một dòng để lấy hồ sơ của đoạn đó. Dùng nút xuất ở đầu trang để lấy bảng tổng hợp hoặc hồ sơ riêng cho các đoạn BOT / DNDA.",
        ],
      ],
      note: "Nếu thiếu một vụ trong kết quả, kiểm tra thời gian quét và danh sách vụ bị loại khỏi phân loại. Vụ bị loại vẫn có thể tra cứu trong “Danh sách vụ”.",
    },
    compare: {
      purpose: "Đánh giá mức tăng, giảm của từng chỉ tiêu so với cùng tháng, quý hoặc năm trước.",
      tasks: [
        ["Thiết lập kỳ so sánh",
          "Chọn tuyến, Văn phòng và nhóm quản lý để giữ cùng phạm vi cho hai kỳ.",
          "Chọn “Tháng” và nhập số từ 1 đến 12, hoặc “Quý” và nhập số từ 1 đến 4. Nếu chọn “Năm”, chỉ cần điền năm cần xem.",
          "Bấm “Cập nhật” và kiểm tra hai nhãn kỳ. Ví dụ, chọn quý 2 năm 2026 sẽ so sánh tháng 4 đến tháng 6 năm 2026 với cùng ba tháng năm 2025.",
        ],
        ["Đọc mức thay đổi",
          "Đọc riêng từng dòng số vụ, số người chết và số người bị thương. Ví dụ, từ 8 lên 10 vụ là tăng 2 vụ, tương ứng 25%.",
          "Xem biểu đồ “Nguyên nhân TNGT trong kỳ” để biết nguyên nhân nào xuất hiện nhiều trong kỳ vừa chọn.",
        ],
      ],
      note: "“Mới phát sinh” nghĩa là kỳ trước bằng 0 và kỳ này lớn hơn 0. Hãy kiểm tra dữ liệu kỳ trước đã được nhập đầy đủ trước khi kết luận.",
    },
    alert: {
      purpose: "Tìm đoạn đường có số vụ tăng gần đây để ưu tiên kiểm tra hiện trường.",
      tasks: [
        ["Xác định đoạn có cảnh báo",
          "Chọn tuyến hoặc Văn phòng cần theo dõi. Phần mềm chia tuyến thành các đoạn 1 km và so sánh 30 ngày gần nhất với 30 ngày liền trước.",
          "Đọc số vụ của hai giai đoạn. Một đoạn được cảnh báo khi có ít nhất 2 vụ trong 30 ngày gần nhất và số vụ cao hơn giai đoạn trước.",
          "Đối chiếu cấp độ cảnh báo, số người chết và bị thương. Ghi lại tuyến và khoảng lý trình để tìm các vụ liên quan trong “Danh sách vụ”.",
          "Xem gợi ý xử lý, sau đó đối chiếu với diễn biến và hiện trạng mặt đường ghi nhận trong từng vụ.",
        ],
      ],
      note: "Ví dụ, đoạn từ Km12 đến trước Km13 tăng từ 1 lên 2 vụ sẽ có cảnh báo. Nếu cả hai giai đoạn đều có 2 vụ thì đoạn đó không xuất hiện trong danh sách cảnh báo tăng.",
    },
    routes: {
      purpose: "Thiết lập danh mục đoạn tuyến từ Excel để xác định đơn vị quản lý, đối chiếu vụ TNGT và vẽ tuyến trên bản đồ.",
      tasks: [
        ["Nạp và kiểm tra dữ liệu tuyến",
          "Bấm “Sao lưu ngay (JSON)” và lưu bản sao trước khi nhập. Chọn “Thuộc Văn phòng” nếu tên file hoặc nội dung chưa thể hiện rõ đơn vị, rồi chọn file Excel.",
          "Mở bảng tính cần kiểm tra. Đối chiếu “Dòng tiêu đề” và các cột tên tuyến, lý trình đầu, lý trình cuối, tọa độ với file nguồn.",
          "Nếu cột chưa khớp, bấm “Tự nhận diện lại cột và cập nhật danh mục tuyến” hoặc chọn thủ công từng cột. Kiểm tra số đoạn và chiều dài theo từng hình thức quản lý trong danh sách tuyến.",
        ],
        ["Gán các vụ chưa khớp danh mục",
          "Bấm “Đối chiếu tên tuyến với dữ liệu vụ”. Xem Văn phòng, tên tuyến gốc, số vụ và khoảng lý trình của từng nhóm.",
          "Nếu tên tuyến đã đúng nhưng lý trình nằm ngoài các đoạn khai báo, kiểm tra Km đầu và Km cuối trong danh mục trước khi gán.",
          "Trong “Gán về tuyến”, chọn đúng đoạn theo Văn phòng, lý trình và đơn vị quản lý. Bấm “Gán”, sau đó kiểm tra các vụ liên quan trong “Danh sách vụ”.",
        ],
      ],
      note: "“Gán” cập nhật thông tin tuyến và đơn vị quản lý cho các vụ chưa khớp, giữ nguyên số Km và mét. Phần mềm ghi nhớ theo tên tuyến gốc và Văn phòng, không tách theo khoảng Km. Gán lại cùng cặp này sẽ thay quy tắc dùng cho các lần nhập sau. Nếu chỉ sai lý trình của một vụ, hãy sửa riêng vụ đó trong “Danh sách vụ”.",
    },
    monthly: {
      purpose: "Theo dõi các kỳ báo cáo mà từng Văn phòng đã gửi và kiểm tra số liệu phần mềm đọc được từ file gốc.",
      tasks: [
        admin && ["Nhập báo cáo của Văn phòng",
          "Chuẩn bị file theo mẫu “BC_TNGT_THÁNG_…”, mỗi trang tính tương ứng một kỳ. Nếu file thiếu tên đơn vị, chọn Văn phòng trước khi nhập.",
          "Chọn cách xử lý khi vụ trùng có số người chết hoặc bị thương khác nhau. Chọn một hoặc nhiều file Excel. Nếu phải chỉ định Văn phòng, nhập riêng từng đơn vị.",
          "Đọc kết quả của từng trang tính. Với trang bị bỏ qua, kiểm tra lại bố cục và tiêu đề theo file mẫu trước khi nhập lại.",
        ],
        ["Đối chiếu với báo cáo gốc",
          "Trong “Các kỳ báo cáo đã cập nhật”, tìm đúng Văn phòng, kỳ và file nguồn. Đọc “Từ ngày” và “Đến ngày” vì kỳ báo cáo có thể trải qua hai tháng.",
          "So sánh số vụ quản lý trực tiếp và số vụ BOT / DN dự án với hai phần tương ứng trong file. Tiếp theo, kiểm tra tổng số vụ, số người chết và bị thương.",
          "Xem cột “Đối chiếu tổng”. Nếu thấy “Lệch”, ghi lại kỳ, Văn phòng và chỉ tiêu chênh lệch để kiểm tra các dòng chi tiết và ô tổng trong file nguồn.",
        ],
      ],
      note: "“Khớp” cho biết các tổng phần mềm đọc được trùng với các ô tổng trong file. Khi so với “Tổng quan”, hãy dùng đúng khoảng ngày và cùng phạm vi quản lý.",
    },
    report: {
      purpose: "Lập báo cáo từ dữ liệu đã lọc, tải bảng tính để đối chiếu hoặc lưu bản PDF theo biểu mẫu hành chính.",
      tasks: [
        ["Chọn số liệu và phụ lục",
          "Mở “So sánh cùng kỳ”, chọn kỳ muốn đưa vào báo cáo và bấm “Cập nhật”. Quay lại “Báo cáo” và kiểm tra tuyến, Văn phòng, khoảng ngày và nhóm quản lý.",
          "Để kèm phụ lục doanh nghiệp dự án, đánh dấu “Kèm biểu tổng hợp BOT / DNDA”. Để lập riêng cho một doanh nghiệp, chọn nhóm B, chọn tên doanh nghiệp ở “DNDA / BOT” rồi dùng nút xuất riêng.",
          "Nếu cần cả dữ liệu tuyến gốc trong file Excel, đánh dấu “Kèm toàn bộ số liệu tuyến đường” trước khi xuất.",
        ],
        ["Tải Excel hoặc lưu PDF",
          "Bấm “Xuất Excel” để tải bảng tính. Mở file và đối chiếu tổng số vụ, số người chết, số người bị thương theo phạm vi đã chọn.",
          "Bấm “In / Lưu PDF”, chọn “Lưu dưới dạng PDF”, khổ A4 và lề mặc định. Kiểm tra tiêu đề, kỳ báo cáo và các trang phụ lục trong bản xem trước rồi lưu.",
        ],
      ],
      note: "Nếu cửa sổ in không xuất hiện, kiểm tra thông báo chặn cửa sổ bật lên của trình duyệt, cho phép trang phần mềm mở cửa sổ rồi thử in lại.",
    },
    settings: {
      purpose: "Quản lý thông tin dùng chung cho báo cáo, tiêu chí phân loại, danh mục tuyến, bản sao dữ liệu và quyền tài khoản.",
      tasks: [
        ["Cập nhật biểu mẫu và tiêu chí",
          "Trong “Thông tin báo cáo”, nhập cơ quan chủ quản, đơn vị ban hành, số ký hiệu, địa danh, chức danh và họ tên người ký.",
          "Kiểm tra độ dài đoạn quét, số tháng quét và các ngưỡng phân loại. Bấm “Lưu cài đặt”, sau đó kiểm tra bản in và kết quả phân loại tại các tab tương ứng.",
        ],
        ["Sao lưu và quản lý danh mục",
          "Trong mục “Dữ liệu”, bấm “Sao lưu (JSON)” trước khi chỉnh sửa hàng loạt. Đặt tên file kèm ngày sao lưu để dễ nhận biết. Khi cần khôi phục, chọn đúng file ở “Phục hồi (JSON)”.",
          "Tìm tuyến theo tên và Văn phòng. Bấm “+ Thêm tuyến” để khai báo đoạn mới hoặc “Sửa” để chỉnh đầy đủ thông tin một đoạn đã có.",
        ],
        ["Cấp hoặc thay đổi quyền truy cập",
          "Ở “Quản lý tài khoản”, nhập họ tên, email đăng nhập và mật khẩu tạm thời ít nhất 8 ký tự. Chọn Khách để xem, Nhân viên để xem và thêm vụ, hoặc Quản trị viên để cấp toàn quyền. Bấm “Thêm tài khoản”.",
          "Để đổi quyền hoặc khóa tài khoản, tìm đúng email, đổi vai trò hoặc trạng thái rồi bấm “Lưu” trên dòng đó. Để trống ô đặt lại mật khẩu nếu muốn giữ mật khẩu hiện tại.",
        ],
      ],
      note: "Các ô sửa trực tiếp trong bảng danh mục tuyến được tự lưu. Đổi tên tuyến hoặc dự án có thể cập nhật cả các vụ đã nhập thuộc đoạn đó, vì vậy hãy kiểm tra kỹ Văn phòng và lý trình trước khi sửa.",
    },
  };
}

export default function HelpPage({ role }) {
  const guides = instructions(role);
  const tabs = visibleTabs(role).filter(([id]) => id !== "help");
  return (
    <section id="tab-help" className="tab">
      <div className="card">
        <h2 className="text-lg font-bold text-blue-900">Hướng dẫn sử dụng</h2>
        <div className="mt-3 divide-y">
          {tabs.map(([id, label]) => {
            const { purpose, tasks, note } = guides[id];
            return (
              <details key={id}>
                <summary className="cursor-pointer py-3 text-blue-900">
                  <span className="font-semibold">{label}</span>
                  <span className="block mt-1 pl-5 text-sm font-normal text-slate-600">
                    <strong>Mục đích</strong> · {purpose}
                  </span>
                </summary>
                <div className="space-y-4 pb-4 sm:pl-5 text-sm leading-6">
                  {tasks.filter(Boolean).map(([title, ...steps]) => (
                    <div key={title}>
                      <h3 className="font-semibold">{title}</h3>
                      <ol className="mt-1 list-decimal pl-6 space-y-1 marker:text-blue-800">
                        {steps.filter(Boolean).map((step) => <li key={step}>{step}</li>)}
                      </ol>
                    </div>
                  ))}
                  <p className="rounded-lg bg-blue-50 px-3 py-2 text-blue-950">
                    <strong>Lưu ý</strong> · {note}
                  </p>
                  <button type="button" className="btn" onClick={() => show(id)}>
                    Mở {label}
                  </button>
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </section>
  );
}
