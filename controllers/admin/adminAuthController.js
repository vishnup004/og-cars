export const adminLogin = async (req, res) => {
    const {email, password} = req.body;

    if(email == process.env.ADMIN_EMAIL && password == process.env.ADMIN_PASSWORD){
        req.session.adminAuth = email;
        return res.redirect("/admin/home");
    }

    return res.redirect("/admin/login");
};

export const adminLogout = async (req, res) => {
    delete req.session.adminAuth;
    return res.redirect("/admin/login");
};
