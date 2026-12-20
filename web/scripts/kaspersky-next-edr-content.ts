/**
 * Long-form product copy for Kaspersky Next EDR Foundations / Optimum.
 * Facts are limited to what Kaspersky publishes on its product pages
 * (kaspersky.com/next-edr-foundations, kaspersky.com/next-edr-optimum).
 * Do not add feature claims that are not on those pages or the datasheet.
 */

export type EdrFaq = { question: string; answer: string };

export type EdrContent = {
  /** First <h2> block: becomes the PDP overview (keep it short). */
  intro: string;
  /** Detail sections, each starting with an <h2>. */
  sections: string[];
  features: string[];
  faqs: EdrFaq[];
  extraSpecs: { label: string; value: string }[];
};

const COMPARE_TABLE = [
  `<table><thead><tr><th>Năng lực</th><th>EDR Foundations</th><th>EDR Optimum</th></tr></thead><tbody>`,
  `<tr><td>Bảo vệ endpoint</td><td>Có</td><td>Có</td></tr>`,
  `<tr><td>Chống ransomware</td><td>Có</td><td>Có</td></tr>`,
  `<tr><td>Bảo mật mạng</td><td>Có</td><td>Có</td></tr>`,
  `<tr><td>Giám sát dịch vụ cloud (Cloud Monitoring)</td><td>Có</td><td>Có</td></tr>`,
  `<tr><td>Bảo mật cloud (Cloud Security)</td><td>Không</td><td>Có</td></tr>`,
  `<tr><td>Tối ưu tác vụ quản trị</td><td>Có</td><td>Có</td></tr>`,
  `<tr><td>Năng lực EDR cơ bản (Basic EDR)</td><td>Có</td><td>Có</td></tr>`,
  `<tr><td>Năng lực EDR thiết yếu (Essential EDR)</td><td>Không</td><td>Có</td></tr>`,
  `<tr><td>Đào tạo an ninh mạng cho đội IT</td><td>Không</td><td>Có</td></tr>`,
  `</tbody></table>`,
].join("");

export const EDR_CONTENT: Record<string, EdrContent> = {
  "kaspersky-next-edr-foundations": {
    intro: [
      `<h2>Kaspersky Next EDR Foundations – Bảo vệ endpoint và phân tích nguyên nhân gốc cho doanh nghiệp</h2>`,
      `<p>Kaspersky Next EDR Foundations là gói nền tảng của dòng Kaspersky Next dành cho doanh nghiệp. Giải pháp kết hợp bảo vệ endpoint chống ransomware, mã độc không tệp (fileless malware), tấn công zero-day và các mối đe dọa mới với khả năng phân tích nguyên nhân gốc (root cause analysis), giúp đội IT biết một cuộc tấn công đã xâm nhập và lan rộng như thế nào.</p>`,
      `<p>KEYON cung cấp license Base Plus thời hạn 1 năm, tính theo số endpoint. Giá niêm yết công khai theo bậc số lượng, đặt từ 5 endpoint và đã bao gồm VAT.</p>`,
    ].join(""),
    sections: [
      [
        `<h2>Kaspersky Next EDR Foundations nằm ở đâu trong dòng Kaspersky Next?</h2>`,
        `<p>Kaspersky Next là dòng sản phẩm bảo mật nhiều bậc dành cho doanh nghiệp ở mọi quy mô. Foundations là bậc khởi đầu: tập trung vào bảo vệ endpoint mạnh, kiểm soát hành vi rủi ro của người dùng và năng lực EDR ở mức cơ bản. Khi nhu cầu tăng lên, doanh nghiệp có thể nâng cấp lên Kaspersky Next EDR Optimum, rồi tiến tới các bậc EDR và XDR cao hơn của dòng Kaspersky Next mà không phải thay nền tảng đang dùng.</p>`,
        `<p>Cách tiếp cận này phù hợp với tổ chức muốn bắt đầu bằng một lớp bảo vệ endpoint vững chắc, có chi phí rõ ràng, rồi mở rộng dần theo quy mô và đội ngũ bảo mật.</p>`,
      ].join(""),
      [
        `<h2>EDR là gì và khác gì phần mềm diệt virus truyền thống?</h2>`,
        `<p>EDR (Endpoint Detection and Response) không chỉ chặn mã độc mà còn phát hiện hoạt động đáng ngờ trên các thiết bị của tổ chức, hỗ trợ điều tra và phản hồi. Phần mềm diệt virus truyền thống chủ yếu ngăn các mã độc đã được nhận diện; EDR bổ sung khả năng phát hiện, điều tra và phản ứng với những mối đe dọa vượt qua tầng phòng ngừa.</p>`,
        `<p>Kaspersky Next EDR Foundations kết hợp bảo vệ endpoint với phân tích nguyên nhân gốc tích hợp sẵn. Doanh nghiệp vừa được ngăn chặn các tấn công phổ biến, vừa có công cụ để hiểu và xử lý sự cố thay vì chỉ chặn những gì đã được nhận diện từ trước.</p>`,
      ].join(""),
      [
        `<h2>Tính năng chính của Kaspersky Next EDR Foundations</h2>`,
        `<ul>`,
        `<li><strong>Chống ransomware và mã độc:</strong> bộ công cụ chống ransomware và chống mã độc đã được kiểm chứng, giúp giữ an toàn cho dữ liệu doanh nghiệp.</li>`,
        `<li><strong>Bảo vệ tệp, web và email:</strong> ngăn mã độc đã biết và chưa biết lây nhiễm lên thiết bị. Cơ chế phòng ngừa dựa trên machine learning được thiết kế để bắt cả các biến thể mới, không chỉ các mối đe dọa đã có trong danh sách chữ ký.</li>`,
        `<li><strong>Quét lỗ hổng định kỳ:</strong> theo dõi các ứng dụng trên endpoint cần cập nhật, cho đội IT một danh sách rõ ràng cần xử lý trước khi bị khai thác.</li>`,
        `<li><strong>Kiểm soát ứng dụng, web và thiết bị:</strong> quản trị viên đặt chính sách về phần mềm được chạy, trang web được truy cập và thiết bị được kết nối. Theo Kaspersky, các cơ chế kiểm soát áp dụng cho Windows, macOS, Android và Linux.</li>`,
        `<li><strong>Phân tích nguyên nhân gốc:</strong> hiển thị trực quan đường đi của cuộc tấn công, từ điểm xâm nhập đến các bước lan rộng, để đóng đúng lỗ hổng thay vì chỉ xử lý một cảnh báo đơn lẻ.</li>`,
        `<li><strong>Cloud discovery và đánh giá lỗ hổng:</strong> cảnh báo các hoạt động đáng ngờ hoặc khoảng hở bảo mật, đồng thời nhận diện dịch vụ cloud đang được sử dụng trong tổ chức.</li>`,
        `<li><strong>Tự động hóa và chính sách dựng sẵn:</strong> giảm số lượng cảnh báo cần phân tích và tự động hóa các tác vụ lặp lại, để đội IT nhỏ vẫn vận hành được mà không cần chuyên môn an ninh mạng chuyên sâu.</li>`,
        `</ul>`,
      ].join(""),
      [
        `<h2>Quản lý tập trung bằng một bảng điều khiển</h2>`,
        `<p>Trung tâm của Kaspersky Next EDR Foundations là bảng điều khiển quản lý trên nền cloud, có chế độ xem Pro hoặc Expert. Quản trị viên theo dõi tình trạng bảo vệ, đặt chính sách kiểm soát và xử lý sự cố cho toàn bộ endpoint từ một nơi, không phải thao tác trên từng máy. Giải pháp có thể triển khai trên cloud để giảm chi phí và công sức thiết lập ban đầu, hoặc on-premise khi yêu cầu về dữ liệu hay tuân thủ đòi hỏi.</p>`,
        `<p>Kaspersky cho biết thời gian kiểm soát hệ thống vào khoảng 15 phút mỗi tuần nhờ các chính sách bảo mật dựng sẵn và tính năng tự động hóa. Bảng điều khiển thu thập và phân tích dữ liệu liên tục trên các endpoint được bảo vệ, cho tầm nhìn chung trong môi trường có nhiều hệ điều hành.</p>`,
      ].join(""),
      [
        `<h2>Kaspersky Next EDR Foundations phù hợp với ai?</h2>`,
        `<ul>`,
        `<li>Doanh nghiệp vừa và nhỏ cần bảo vệ endpoint cấp doanh nghiệp nhưng không có đội an ninh mạng riêng.</li>`,
        `<li>Tổ chức đang dùng phần mềm diệt virus phổ thông và muốn nâng lên giải pháp có phân tích nguyên nhân gốc, kiểm soát thiết bị và quản trị tập trung.</li>`,
        `<li>Đội IT cần kiểm soát ứng dụng, truy cập web và thiết bị ngoại vi để giảm rủi ro từ hành vi hằng ngày của người dùng.</li>`,
        `<li>Doanh nghiệp có nhiều hệ điều hành (Windows, macOS, Linux) và muốn quản lý trên một bảng điều khiển duy nhất.</li>`,
        `<li>Đơn vị muốn bắt đầu với chi phí rõ ràng và có lộ trình nâng cấp lên Optimum hoặc các bậc cao hơn khi cần.</li>`,
        `</ul>`,
      ].join(""),
      [
        `<h2>So sánh Kaspersky Next EDR Foundations và EDR Optimum</h2>`,
        `<p>Bảng dưới đây tóm tắt khác biệt về phạm vi tính năng giữa hai gói theo bảng so sánh của Kaspersky. Nếu cần cloud security, năng lực EDR thiết yếu hoặc đào tạo an ninh mạng cho đội IT, hãy cân nhắc Kaspersky Next EDR Optimum.</p>`,
        COMPARE_TABLE,
        `<p><a href="/products/kaspersky-next-edr-optimum">Xem Kaspersky Next EDR Optimum</a></p>`,
      ].join(""),
    ],
    features: [
      "Chống ransomware, mã độc không tệp và tấn công zero-day trên endpoint",
      "Bảo vệ tệp, web và email bằng cơ chế phòng ngừa dựa trên machine learning",
      "Phân tích nguyên nhân gốc với đường đi tấn công hiển thị trực quan",
      "Quét lỗ hổng định kỳ cho ứng dụng trên endpoint",
      "Kiểm soát ứng dụng, web và thiết bị bằng chính sách tập trung",
      "Cloud discovery và đánh giá lỗ hổng bảo mật",
      "Bảng điều khiển cloud hoặc on-premise, chế độ xem Pro và Expert",
      "License Base Plus 1 năm, giá theo bậc số lượng từ 5 endpoint, đã gồm VAT",
    ],
    faqs: [
      {
        question: "Kaspersky Next EDR Foundations là gì?",
        answer:
          "Là gói nền tảng của dòng Kaspersky Next dành cho doanh nghiệp, kết hợp bảo vệ endpoint chống ransomware và mã độc với phân tích nguyên nhân gốc, kiểm soát ứng dụng, web, thiết bị và quản trị tập trung.",
      },
      {
        question: "EDR khác gì phần mềm diệt virus truyền thống?",
        answer:
          "Phần mềm diệt virus truyền thống chủ yếu ngăn mã độc đã biết. EDR bổ sung phát hiện, điều tra và phản hồi với các mối đe dọa lọt qua tầng phòng ngừa. Foundations kết hợp cả hai: bảo vệ endpoint và phân tích nguyên nhân gốc.",
      },
      {
        question: "Làm sao biết một cuộc tấn công đã xâm nhập vào hệ thống như thế nào?",
        answer:
          "Kaspersky Next EDR Foundations cung cấp phân tích nguyên nhân gốc với đường đi tấn công hiển thị trực quan, cho thấy cuộc tấn công vào bằng đường nào và đã lan rộng ra sao để đội IT đóng đúng điểm yếu.",
      },
      {
        question: "Giải pháp bảo vệ doanh nghiệp trước ransomware như thế nào?",
        answer:
          "Foundations dùng công cụ chống ransomware và chống mã độc đã được kiểm chứng, cùng bảo vệ tệp, web, email và cơ chế phòng ngừa dựa trên machine learning để ngăn mã độc đã biết và chưa biết.",
      },
      {
        question: "Có tìm được phần mềm lỗi thời trên máy tính của công ty không?",
        answer:
          "Có. Giải pháp quét lỗ hổng định kỳ và chỉ ra các ứng dụng trên endpoint cần cập nhật, giúp đội IT xử lý trước khi bị khai thác.",
      },
      {
        question: "Có chặn được nhân viên cài ứng dụng rủi ro hoặc cắm thiết bị lạ không?",
        answer:
          "Có thể thông qua kiểm soát ứng dụng, web và thiết bị. Quản trị viên đặt chính sách về phần mềm được chạy, trang web được truy cập và thiết bị được kết nối.",
      },
      {
        question: "Doanh nghiệp không có đội bảo mật riêng có dùng được không?",
        answer:
          "Giải pháp được thiết kế với chính sách bảo mật dựng sẵn, tự động hóa tác vụ lặp lại và bảng điều khiển đơn giản, phù hợp đội IT nhỏ. Kaspersky cho biết thời gian kiểm soát khoảng 15 phút mỗi tuần.",
      },
      {
        question: "Kaspersky Next EDR Foundations triển khai trên cloud hay on-premise?",
        answer:
          "Cả hai. Bảng điều khiển có thể triển khai trên cloud hoặc on-premise, với chế độ xem Pro hoặc Expert tùy mức kiểm soát mà đội IT cần.",
      },
      {
        question: "Foundations bảo vệ những hệ điều hành nào?",
        answer:
          "Theo Kaspersky, giải pháp bảo vệ endpoint trên Windows, macOS, Linux và máy chủ; các cơ chế kiểm soát áp dụng cho Windows, macOS, Android và Linux. Hãy đối chiếu phiên bản hệ điều hành cụ thể với tài liệu của Kaspersky hoặc hỏi KEYON trước khi đặt hàng.",
      },
      {
        question: "Khi nào nên nâng cấp từ Foundations lên Optimum?",
        answer:
          "Khi doanh nghiệp cần thêm cloud security, năng lực EDR thiết yếu hoặc đào tạo an ninh mạng cho đội IT. Optimum thuộc cùng dòng Kaspersky Next nên có thể nâng cấp theo nhu cầu.",
      },
    ],
    extraSpecs: [
      { label: "Triển khai", value: "Cloud hoặc on-premise" },
      { label: "Chế độ xem bảng điều khiển", value: "Pro hoặc Expert" },
    ],
  },

  "kaspersky-next-edr-optimum": {
    intro: [
      `<h2>Kaspersky Next EDR Optimum – EDR tinh gọn cho đội IT nhỏ, điều tra và phản hồi nhanh</h2>`,
      `<p>Kaspersky Next EDR Optimum kết hợp EDR với bảo vệ endpoint mạnh, giúp doanh nghiệp tránh gián đoạn hoạt động trước các mối đe dọa né tránh. Giải pháp có tầm nhìn về mối đe dọa, điều tra nhanh và phản hồi có hướng dẫn, kèm quét IoC, kiểm soát bất thường thích ứng, quản lý bản vá và mã hóa, bảo vệ cloud và Microsoft 365, cùng đào tạo an ninh mạng tích hợp cho đội IT.</p>`,
      `<p>KEYON cung cấp license Base Plus thời hạn 1 năm, tính theo số endpoint. Giá niêm yết công khai theo bậc số lượng, đặt từ 5 endpoint và đã bao gồm VAT.</p>`,
    ].join(""),
    sections: [
      [
        `<h2>Kaspersky Next EDR Optimum dành cho ai?</h2>`,
        `<p>Optimum là bậc cao hơn Foundations trong dòng Kaspersky Next, dành cho doanh nghiệp vừa và nhỏ có đội ngũ an ninh mạng gọn muốn phát hiện và phản ứng với mối đe dọa tốt hơn mà không làm hệ thống phức tạp thêm. Giải pháp xây trên nền bảo vệ endpoint thiết yếu và bổ sung chiều sâu điều tra mà tổ chức đang phát triển thường cần: quét IoC, phân tích nguyên nhân gốc, công cụ phản hồi có hướng dẫn và kiểm soát bề mặt tấn công.</p>`,
        `<p>Theo Kaspersky, Optimum giúp đội IT nâng năng lực ứng phó sự cố và tích lũy chuyên môn mà không tốn quá nhiều thời gian.</p>`,
      ].join(""),
      [
        `<h2>Tính năng chính của Kaspersky Next EDR Optimum</h2>`,
        `<ul>`,
        `<li><strong>EDR kết hợp bảo vệ endpoint:</strong> phòng thủ trực tiếp và vững chắc trước nhiều loại mối đe dọa, kết hợp phát hiện và phản hồi trên endpoint.</li>`,
        `<li><strong>Phát hiện bán tự động mối đe dọa nâng cao:</strong> giúp đội IT thấy những mối đe dọa né tránh được lớp phòng ngừa tự động, với tầm nhìn rõ ràng về diễn biến.</li>`,
        `<li><strong>Quét IoC (Indicator of Compromise):</strong> tìm bằng chứng mối đe dọa như mã băm tệp hoặc địa chỉ mạng đáng ngờ trên toàn bộ endpoint, hỗ trợ thêm IoC tùy chỉnh để chủ động săn tìm mối đe dọa cụ thể.</li>`,
        `<li><strong>Phân tích nguyên nhân gốc và điều tra nhanh:</strong> xác định điểm xâm nhập và các bước tấn công đã thực hiện để xử lý triệt để.</li>`,
        `<li><strong>Phản hồi có hướng dẫn:</strong> thẻ cảnh báo chỉ các bước cần làm, ví dụ xác định nguyên nhân gốc, cô lập máy bị ảnh hưởng và ngăn tệp độc hại chạy lại.</li>`,
        `<li><strong>Kiểm soát bất thường thích ứng (adaptive anomaly control):</strong> học hành vi bình thường trong môi trường và chặn các hành động nằm ngoài mẫu đó.</li>`,
        `<li><strong>Quản lý lỗ hổng, bản vá và mã hóa:</strong> tập trung việc tìm phần mềm lỗi thời, triển khai bản vá và quản lý mã hóa trong cùng một giải pháp, giảm số công cụ rời rạc.</li>`,
        `<li><strong>Bảo vệ cloud và Microsoft 365:</strong> nhận diện dịch vụ cloud đang được dùng, chặn ứng dụng không được phép để kiểm soát shadow IT và tìm dữ liệu nhạy cảm lưu trong các ứng dụng Microsoft 365.</li>`,
        `<li><strong>Đào tạo an ninh mạng tích hợp:</strong> giúp đội IT cải thiện khả năng phát hiện mối đe dọa và chất lượng dữ liệu thu thập khi xử lý sự cố.</li>`,
        `</ul>`,
      ].join(""),
      [
        `<h2>Bốn tình huống thực tế mà Optimum hỗ trợ</h2>`,
        `<ul>`,
        `<li><strong>Đã phát hiện mối đe dọa, bước tiếp theo là gì?</strong> Làm theo các bước trong thẻ cảnh báo để xác định nguyên nhân gốc, cô lập máy và ngăn tệp độc hại thực thi lại.</li>`,
        `<li><strong>Doanh nghiệp cùng ngành đang bị tấn công:</strong> lấy mã băm tệp độc hại từ các nguồn công bố như securelist.com, rồi chạy quét IoC trên toàn bộ endpoint để tìm mối đe dọa tiềm ẩn.</li>`,
        `<li><strong>Dịch vụ cloud đang dùng ngoài tầm kiểm soát:</strong> xác định dịch vụ cloud nào đang được sử dụng, chặn ứng dụng trái phép và tìm dữ liệu nhạy cảm trong ứng dụng Microsoft 365.</li>`,
        `<li><strong>Tác vụ lặp lại tốn thời gian:</strong> quản lý lỗ hổng, bản vá và mã hóa tập trung, dùng tự động hóa để điều chỉnh mức độ gia cố hệ thống theo hành vi người dùng.</li>`,
        `</ul>`,
      ].join(""),
      [
        `<h2>Triển khai cloud hoặc on-premise, tối ưu chi phí vận hành</h2>`,
        `<p>Kaspersky Next EDR Optimum có thể triển khai trên cloud để giảm tổng chi phí sở hữu nhờ nhiều tính năng tự động hóa, hoặc cài đặt on-premise khi tổ chức cần toàn quyền kiểm soát. Theo Kaspersky, thời gian kiểm soát hệ thống vào khoảng 15 phút mỗi tuần.</p>`,
        `<p>Khi nhu cầu bảo mật mở rộng, Optimum cho phép nâng cấp liền mạch lên XDR hoặc MXDR thiết yếu thuộc dòng Kaspersky Next, không phải thay nền tảng đang chạy. Kaspersky cũng cung cấp các module bảo mật bổ sung cho Next Optimum. Module bổ sung không nằm trong giá niêm yết dưới đây; liên hệ KEYON nếu bạn cần tư vấn thêm.</p>`,
      ].join(""),
      [
        `<h2>Nên chọn Kaspersky Next EDR Optimum khi nào?</h2>`,
        `<ul>`,
        `<li>Bảo vệ tự động không còn đủ và đội IT cần điều tra, phản ứng với các mối đe dọa né tránh.</li>`,
        `<li>Cần quét IoC, phân tích nguyên nhân gốc và phản hồi có hướng dẫn mà không muốn hệ thống phức tạp thêm.</li>`,
        `<li>Doanh nghiệp dùng nhiều dịch vụ cloud và Microsoft 365, cần kiểm soát shadow IT và dữ liệu nhạy cảm.</li>`,
        `<li>Muốn tập trung quản lý lỗ hổng, bản vá và mã hóa trong cùng giải pháp.</li>`,
        `<li>Đội IT nhỏ muốn nâng cao kỹ năng an ninh mạng ngay trong sản phẩm.</li>`,
        `</ul>`,
        `<p>Nếu nhu cầu hiện tại chỉ là bảo vệ endpoint nền tảng với EDR cơ bản, bạn có thể bắt đầu với <a href="/products/kaspersky-next-edr-foundations">Kaspersky Next EDR Foundations</a> và nâng cấp khi cần.</p>`,
      ].join(""),
      [
        `<h2>So sánh Kaspersky Next EDR Optimum và EDR Foundations</h2>`,
        `<p>Bảng dưới đây tóm tắt phạm vi tính năng của hai gói theo bảng so sánh của Kaspersky.</p>`,
        COMPARE_TABLE,
      ].join(""),
    ],
    features: [
      "EDR kết hợp bảo vệ endpoint, phát hiện bán tự động mối đe dọa nâng cao",
      "Quét IoC và hỗ trợ thêm IoC tùy chỉnh",
      "Phân tích nguyên nhân gốc, điều tra nhanh và phản hồi có hướng dẫn",
      "Kiểm soát bất thường thích ứng",
      "Quản lý lỗ hổng, bản vá và mã hóa trong một giải pháp",
      "Bảo vệ cloud và Microsoft 365, kiểm soát shadow IT",
      "Đào tạo an ninh mạng tích hợp cho đội IT",
      "License Base Plus 1 năm, giá theo bậc số lượng từ 5 endpoint, đã gồm VAT",
    ],
    faqs: [
      {
        question: "Kaspersky Next EDR Optimum là gì?",
        answer:
          "Là gói bậc cao hơn Foundations trong dòng Kaspersky Next, kết hợp EDR với bảo vệ endpoint, quét IoC, phân tích nguyên nhân gốc, phản hồi có hướng dẫn và kiểm soát bề mặt tấn công, dành cho doanh nghiệp có đội IT gọn.",
      },
      {
        question: "EDR cơ bản và EDR nâng cao khác nhau thế nào?",
        answer:
          "EDR cơ bản bổ sung phát hiện và phản hồi lên trên phòng ngừa. Bậc cao hơn cho tầm nhìn sâu hơn và điều tra có hướng dẫn nhanh hơn. Optimum bổ sung quét IoC, phân tích nguyên nhân gốc và công cụ phản hồi có hướng dẫn.",
      },
      {
        question: "Làm sao phát hiện các mối đe dọa lọt qua phòng thủ tự động?",
        answer:
          "Optimum dùng phát hiện bán tự động để tìm mối đe dọa nâng cao và cho tầm nhìn rõ ràng, giúp đội IT thấy những gì lớp phòng ngừa tự động bỏ sót và có công cụ để điều tra.",
      },
      {
        question: "Quét IoC là gì và có ích gì?",
        answer:
          "IoC (Indicator of Compromise) là bằng chứng cho thấy có mối đe dọa, như mã băm tệp hoặc địa chỉ mạng đáng ngờ. Optimum quét IoC trên endpoint và cho thêm IoC tùy chỉnh, giúp chủ động săn tìm dấu hiệu của một cuộc tấn công đã biết thay vì chờ cảnh báo.",
      },
      {
        question: "Đội IT nhỏ có ứng phó sự cố nhanh được không?",
        answer:
          "Optimum cung cấp công cụ điều tra nhanh và phản hồi có hướng dẫn, chỉ từng bước như xác định nguyên nhân gốc, cô lập máy và ngăn tệp độc hại chạy lại, phù hợp đội ngũ bảo mật nhỏ.",
      },
      {
        question: "Kiểm soát bất thường thích ứng hoạt động thế nào?",
        answer:
          "Tính năng học hành vi bình thường trong môi trường của doanh nghiệp và chặn các hành động nằm ngoài mẫu đó, giúp ngăn việc lạm dụng công cụ hợp pháp hoặc hành vi người dùng mà chỉ dùng chữ ký sẽ bỏ sót.",
      },
      {
        question: "Optimum có quản lý bản vá và mã hóa không?",
        answer:
          "Có. Ngoài đánh giá lỗ hổng và bản vá, Optimum bổ sung quản lý bản vá và quản lý mã hóa, giúp xử lý phần mềm lỗi thời và bảo vệ dữ liệu từ cùng một giải pháp.",
      },
      {
        question: "Optimum có bảo vệ dịch vụ cloud và Microsoft 365 không?",
        answer:
          "Có. Optimum bổ sung bảo vệ cloud và Microsoft 365, gồm nhận diện dịch vụ cloud đang dùng, chặn ứng dụng không được phép và tìm dữ liệu nhạy cảm trong ứng dụng Microsoft 365.",
      },
      {
        question: "Khi nào nên nâng cấp từ EDR cơ bản lên Optimum?",
        answer:
          "Khi bảo vệ tự động không còn đủ và đội IT cần điều tra, phản ứng với các mối đe dọa né tránh, hoặc cần cloud security và đào tạo an ninh mạng tích hợp.",
      },
      {
        question: "Có thể nâng cấp từ Optimum lên XDR khi nhu cầu tăng không?",
        answer:
          "Có. Theo Kaspersky, Optimum hỗ trợ nâng cấp liền mạch lên XDR hoặc MXDR thiết yếu trong dòng Kaspersky Next mà không cần thay nền tảng đang chạy.",
      },
    ],
    extraSpecs: [
      { label: "Triển khai", value: "Cloud hoặc on-premise" },
      { label: "Nâng cấp", value: "XDR / MXDR thiết yếu trong dòng Kaspersky Next" },
    ],
  },
};
